import { decrypt, encrypt } from './crypto.ts';
import { getDb } from './db.ts';

export type LlmProvider = 'openrouter' | 'scaleway';
export type Provider = LlmProvider | 'replicate';
export type UsageKind = 'chat' | 'image';
export type ChatModel = { provider: LlmProvider; id: string; name: string; reasoning: boolean };
/** Eindeutiger Schlüssel eines Sprachmodells über alle Anbieter */
export const chatModelKey = (m: Pick<ChatModel, 'provider' | 'id'>) => `${m.provider}:${m.id}`;
export type ImageModel = { id: string; name: string; description: string };
export type Limits = {
	chatDay: number;
	imageDay: number;
	chatIpHour: number;
	imageIpHour: number;
	maxTokens: number;
};

export const DEFAULT_LIMITS: Limits = {
	chatDay: 500,
	imageDay: 100,
	chatIpHour: 30,
	imageIpHour: 10,
	maxTokens: 4000
};

function get<T>(key: string, fallback: T): T {
	const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key) as
		| { value: string }
		| undefined;
	if (!row) return fallback;
	try {
		return JSON.parse(row.value) as T;
	} catch {
		return fallback;
	}
}

function set(key: string, value: unknown) {
	getDb()
		.prepare(
			'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
		)
		.run(key, JSON.stringify(value));
}

function remove(key: string) {
	getDb().prepare('DELETE FROM settings WHERE key = ?').run(key);
}

export const isActive = () => get('active', false);
export const setActive = (active: boolean) => set('active', active);

export function getKey(provider: Provider): string | null {
	const stored = get<string | null>(`key:${provider}`, null);
	if (!stored) return null;
	try {
		return decrypt(stored);
	} catch {
		return null; // APP_SECRET wurde geändert
	}
}
export function setKey(provider: Provider, key: string) {
	set(`key:${provider}`, encrypt(key));
}
export const removeKey = (provider: Provider) => remove(`key:${provider}`);
/** Nur die letzten vier Zeichen, für die Anzeige im Admin-Bereich */
export function keyHint(provider: Provider) {
	const key = getKey(provider);
	return key ? `…${key.slice(-4)}` : null;
}

export const getChatModels = () =>
	// ältere Einträge ohne Anbieter stammen von OpenRouter
	get<ChatModel[]>('models:chat', []).map((m) => ({ ...m, provider: m.provider ?? 'openrouter' }));
export const setChatModels = (models: ChatModel[]) => set('models:chat', models);
export const getImageModels = () => get<ImageModel[]>('models:image', []);
export const setImageModels = (models: ImageModel[]) => set('models:image', models);

export const getLimits = (): Limits => ({ ...DEFAULT_LIMITS, ...get<Partial<Limits>>('limits', {}) });
export const setLimits = (limits: Limits) => set('limits', limits);

const today = () => new Date().toISOString().slice(0, 10);

export function usageToday(kind: UsageKind) {
	const row = getDb().prepare('SELECT count FROM usage WHERE day = ? AND kind = ?').get(today(), kind) as
		| { count: number }
		| undefined;
	return row?.count ?? 0;
}

export function countUsage(kind: UsageKind) {
	getDb()
		.prepare(
			'INSERT INTO usage (day, kind, count) VALUES (?, ?, 1) ON CONFLICT(day, kind) DO UPDATE SET count = count + 1'
		)
		.run(today(), kind);
}
