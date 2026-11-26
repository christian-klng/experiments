import type { RequestHandler } from './$types';
import { errorResponse, guard } from '#lib/server/guard.ts';
import { chatCompletionStream, upstreamErrorMessage } from '#lib/server/openrouter.ts';
import { countUsage, getChatModels, getLimits } from '#lib/server/settings.ts';

const MAX_PROMPT = 8000;

/** Ein Prompt, eine Antwort. Antwortet als NDJSON-Strom: {type: 'reasoning' | 'content' | 'error', text}. */
export const POST: RequestHandler = async (event) => {
	const body = await event.request.json().catch(() => null);
	const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
	const model = getChatModels().find((m) => m.id === body?.model);
	if (!model) return errorResponse('bad_model', 400);
	if (!prompt || prompt.length > MAX_PROMPT) return errorResponse('bad_input', 400);

	const g = guard(event, 'chat');
	if ('error' in g) return g.error;

	const abort = new AbortController();
	let upstream: Response;
	try {
		upstream = await chatCompletionStream(
			g.key,
			{
				model: model.id,
				messages: [{ role: 'user', content: prompt }],
				max_tokens: getLimits().maxTokens,
				...(model.reasoning ? { reasoning: { enabled: true } } : {})
			},
			abort.signal
		);
	} catch (e) {
		return errorResponse('upstream', 502, e instanceof Error ? e.message : undefined);
	}
	if (!upstream.ok || !upstream.body) {
		return errorResponse('upstream', 502, upstreamErrorMessage(await upstream.text(), upstream.status));
	}
	countUsage('chat');

	const reader = upstream.body.getReader();
	const decoder = new TextDecoder();
	const encoder = new TextEncoder();
	let buffer = '';
	const stream = new ReadableStream<Uint8Array>({
		async pull(controller) {
			const send = (type: string, text: string) =>
				controller.enqueue(encoder.encode(JSON.stringify({ type, text }) + '\n'));
			try {
				const { done, value } = await reader.read();
				if (done) return controller.close();
				buffer += decoder.decode(value, { stream: true });
				const lines = buffer.split('\n');
				buffer = lines.pop() ?? '';
				let sent = false;
				for (const line of lines) {
					if (!line.startsWith('data:')) continue; // Kommentare und Leerzeilen
					const data = line.slice(5).trim();
					if (!data || data === '[DONE]') continue;
					let json: any;
					try {
						json = JSON.parse(data);
					} catch {
						continue;
					}
					if (json.error) {
						send('error', String(json.error.message ?? 'Fehler').slice(0, 300));
						sent = true;
						continue;
					}
					const delta = json.choices?.[0]?.delta;
					if (typeof delta?.reasoning === 'string' && delta.reasoning) {
						send('reasoning', delta.reasoning);
						sent = true;
					}
					if (typeof delta?.content === 'string' && delta.content) {
						send('content', delta.content);
						sent = true;
					}
				}
				// Leere Zeile hält den Strom in Bewegung, wenn nichts Verwertbares dabei war.
				if (!sent) controller.enqueue(encoder.encode('\n'));
			} catch (e) {
				if (!abort.signal.aborted) send('error', e instanceof Error ? e.message : 'Fehler');
				controller.close();
			}
		},
		cancel() {
			abort.abort();
		}
	});
	return new Response(stream, {
		headers: {
			'Content-Type': 'application/x-ndjson; charset=utf-8',
			'Cache-Control': 'no-cache, no-transform',
			'X-Accel-Buffering': 'no'
		}
	});
};
