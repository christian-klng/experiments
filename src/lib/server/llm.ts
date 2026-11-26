import { config } from './config.ts';
import type { ChatModel, LlmProvider } from './settings.ts';

/** Anbieter für Sprachmodelle. Beide sprechen die Chat-Completions-API von OpenAI. */
export const LLM_PROVIDERS: LlmProvider[] = ['scaleway', 'openrouter'];

const api = (p: LlmProvider) => (p === 'scaleway' ? config.scalewayApi : config.openrouterApi);
const auth = (key: string) => ({ Authorization: `Bearer ${key}` });

const cache = new Map<LlmProvider, { at: number; data: ChatModel[] }>();
export const clearCatalog = (p: LlmProvider) => cache.delete(p);

/** Modellkatalog eines Anbieters, 10 Minuten zwischengespeichert. */
export async function listModels(p: LlmProvider, key: string): Promise<ChatModel[]> {
	const cached = cache.get(p);
	if (cached && Date.now() - cached.at < 10 * 60 * 1000) return cached.data;
	const res = await fetch(`${api(p)}/models`, { headers: auth(key), signal: AbortSignal.timeout(15000) });
	if (!res.ok) throw new Error(`${p} HTTP ${res.status}`);
	const json = (await res.json()) as { data?: any[] };
	const data = (json.data ?? [])
		.filter((m) =>
			p === 'openrouter'
				? (m.architecture?.output_modalities ?? ['text']).includes('text')
				: // Scaleway listet auch Modelle für Embeddings, Reranking und Sprache
					!/embed|bge-|rerank|whisper/i.test(String(m.id))
		)
		.map((m) => ({
			provider: p,
			id: String(m.id),
			name: String(m.name ?? m.id),
			// Scaleway schaltet Reasoning bei fähigen Modellen von selbst ein und meldet die Fähigkeit nicht im Katalog.
			reasoning: Array.isArray(m.supported_parameters) && m.supported_parameters.includes('reasoning')
		}))
		.sort((a, b) => a.name.localeCompare(b.name));
	cache.set(p, { at: Date.now(), data });
	return data;
}

export async function testLlmKey(p: LlmProvider, key: string) {
	try {
		if (p === 'openrouter') {
			const res = await fetch(`${api(p)}/key`, { headers: auth(key), signal: AbortSignal.timeout(15000) });
			if (!res.ok) return { ok: false, detail: `HTTP ${res.status}` };
			const d = ((await res.json()) as { data?: any }).data ?? {};
			const usage = typeof d.usage === 'number' ? `$${d.usage.toFixed(2)}` : '?';
			const limit = typeof d.limit === 'number' ? `$${d.limit.toFixed(2)}` : '∞';
			return { ok: true, detail: `${d.label ?? 'OpenRouter'} · ${usage} / ${limit}` };
		}
		clearCatalog(p);
		const models = await listModels(p, key);
		return { ok: true, detail: `Scaleway · ${models.length}` };
	} catch (e) {
		return { ok: false, detail: e instanceof Error ? e.message : String(e) };
	}
}

export function upstreamErrorMessage(text: string, status: number) {
	try {
		const j = JSON.parse(text);
		const msg = j?.error?.message ?? (typeof j?.error === 'string' ? j.error : null) ?? j?.message ?? j?.detail ?? j?.title;
		return String(msg ?? `HTTP ${status}`).slice(0, 300);
	} catch {
		return `HTTP ${status}`;
	}
}

export function chatCompletionStream(
	p: LlmProvider,
	key: string,
	body: Record<string, unknown>,
	signal: AbortSignal
) {
	return fetch(`${api(p)}/chat/completions`, {
		method: 'POST',
		headers: { ...auth(key), 'Content-Type': 'application/json' },
		body: JSON.stringify({ ...body, stream: true }),
		signal
	});
}

export type Piece = { type: 'reasoning' | 'content' | 'reclassify'; text: string };

/** Trennt <think>…</think> aus dem Antworttext heraus (ältere Reasoning-Modelle).
    Fehlt das öffnende Tag, meldet 'reclassify', dass alles Bisherige Gedankengang war. */
export function thinkSplitter() {
	const OPEN = '<think>';
	const CLOSE = '</think>';
	let inThink = false;
	let pending = '';
	return (chunk: string, flush = false): Piece[] => {
		const out: Piece[] = [];
		const emit = (text: string) => {
			if (text) out.push({ type: inThink ? 'reasoning' : 'content', text });
		};
		pending += chunk;
		for (;;) {
			const close = pending.indexOf(CLOSE);
			const open = inThink ? -1 : pending.indexOf(OPEN);
			if (open >= 0 && (close < 0 || open < close)) {
				emit(pending.slice(0, open));
				pending = pending.slice(open + OPEN.length);
				inThink = true;
				continue;
			}
			if (close >= 0) {
				emit(pending.slice(0, close));
				if (!inThink) out.push({ type: 'reclassify', text: '' });
				pending = pending.slice(close + CLOSE.length);
				inThink = false;
				continue;
			}
			// Ein möglicherweise angefangenes Tag am Ende zurückhalten
			let keep = 0;
			if (!flush) {
				for (let k = Math.min(CLOSE.length - 1, pending.length); k > 0 && !keep; k--) {
					const tail = pending.slice(-k);
					if (CLOSE.startsWith(tail) || (!inThink && OPEN.startsWith(tail))) keep = k;
				}
			}
			emit(pending.slice(0, pending.length - keep));
			pending = pending.slice(pending.length - keep);
			return out;
		}
	};
}
