import { config } from './config.ts';
import type { ChatModel } from './settings.ts';

const api = () => config.openrouterApi;
let cache: { at: number; data: ChatModel[] } | null = null;

/** Öffentlicher Modellkatalog von OpenRouter (nur Modelle mit Textausgabe), 10 Minuten zwischengespeichert. */
export async function listOpenrouterModels(): Promise<ChatModel[]> {
	if (cache && Date.now() - cache.at < 10 * 60 * 1000) return cache.data;
	const res = await fetch(`${api()}/models`, { signal: AbortSignal.timeout(15000) });
	if (!res.ok) throw new Error(`OpenRouter HTTP ${res.status}`);
	const json = (await res.json()) as { data?: any[] };
	const data = (json.data ?? [])
		.filter((m) => (m.architecture?.output_modalities ?? ['text']).includes('text'))
		.map((m) => ({
			id: String(m.id),
			name: String(m.name ?? m.id),
			reasoning: Array.isArray(m.supported_parameters) && m.supported_parameters.includes('reasoning')
		}))
		.sort((a, b) => a.name.localeCompare(b.name));
	cache = { at: Date.now(), data };
	return data;
}

export async function testOpenrouterKey(key: string) {
	try {
		const res = await fetch(`${api()}/key`, {
			headers: { Authorization: `Bearer ${key}` },
			signal: AbortSignal.timeout(15000)
		});
		if (!res.ok) return { ok: false, detail: `HTTP ${res.status}` };
		const d = ((await res.json()) as { data?: any }).data ?? {};
		const usage = typeof d.usage === 'number' ? `$${d.usage.toFixed(2)}` : '?';
		const limit = typeof d.limit === 'number' ? `$${d.limit.toFixed(2)}` : '∞';
		return { ok: true, detail: `${d.label ?? 'OpenRouter'} · ${usage} / ${limit}` };
	} catch (e) {
		return { ok: false, detail: e instanceof Error ? e.message : String(e) };
	}
}

export function upstreamErrorMessage(text: string, status: number) {
	try {
		const j = JSON.parse(text);
		return String(j?.error?.message ?? j?.detail ?? j?.title ?? `HTTP ${status}`).slice(0, 300);
	} catch {
		return `HTTP ${status}`;
	}
}

export function chatCompletionStream(
	key: string,
	body: Record<string, unknown>,
	signal: AbortSignal
) {
	return fetch(`${api()}/chat/completions`, {
		method: 'POST',
		headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
		body: JSON.stringify({ ...body, stream: true }),
		signal
	});
}
