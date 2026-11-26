import { fail, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { SESSION_COOKIE, SESSION_SECONDS, checkPassword, createSession } from '#lib/server/auth.ts';
import { config } from '#lib/server/config.ts';
import { clientIp } from '#lib/server/guard.ts';
import { LLM_PROVIDERS, clearCatalog, listModels, testLlmKey } from '#lib/server/llm.ts';
import { hit } from '#lib/server/ratelimit.ts';
import { fetchModel, testReplicateKey } from '#lib/server/replicate.ts';
import {
	DEFAULT_LIMITS,
	chatModelKey,
	getChatModels,
	getImageModels,
	getKey,
	getLimits,
	isActive,
	keyHint,
	removeKey,
	setActive,
	setChatModels,
	setImageModels,
	setKey,
	setLimits,
	usageToday,
	type ChatModel,
	type Limits,
	type Provider
} from '#lib/server/settings.ts';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.admin) return { authed: false as const, configured: config.configured };
	const { catalog, failed: catalogFailed } = await loadCatalog();
	return {
		authed: true as const,
		configured: true,
		active: isActive(),
		keys: { scaleway: keyHint('scaleway'), openrouter: keyHint('openrouter'), replicate: keyHint('replicate') },
		limits: getLimits(),
		chatModels: getChatModels(),
		imageModels: getImageModels(),
		catalog: catalog.map((m) => ({ ...m, key: chatModelKey(m) })),
		catalogFailed,
		usage: { chat: usageToday('chat'), image: usageToday('image') }
	};
};

/** Kataloge aller Anbieter mit gespeichertem Schlüssel */
async function loadCatalog() {
	const catalog: ChatModel[] = [];
	const failed: string[] = [];
	await Promise.all(
		LLM_PROVIDERS.map(async (p) => {
			const key = getKey(p);
			if (!key) return;
			try {
				catalog.push(...(await listModels(p, key)));
			} catch {
				failed.push(p);
			}
		})
	);
	catalog.sort((a, b) => a.name.localeCompare(b.name));
	return { catalog, failed };
}

type Result = { section: string; ok: boolean; code: string; detail?: string };
const done = (section: string, code = 'saved', detail?: string): Result => ({ section, ok: true, code, detail });
const failed = (status: number, section: string, code: string, detail?: string) =>
	fail(status, { section, ok: false, code, detail } satisfies Result);

const provider = (form: FormData): Provider | null => {
	const p = form.get('provider');
	return p === 'openrouter' || p === 'scaleway' || p === 'replicate' ? p : null;
};

/** Alle Aktionen außer der Anmeldung brauchen eine gültige Sitzung. */
function admin<T>(section: string, action: (event: RequestEvent, form: FormData) => T | Promise<T>) {
	return async (event: RequestEvent) => {
		if (!event.locals.admin) return failed(401, section, 'unauthorized');
		return action(event, await event.request.formData());
	};
}

export const actions: Actions = {
	login: async (event) => {
		if (!hit(`login:${clientIp(event)}`, 8, 15 * 60 * 1000)) return failed(429, 'login', 'loginThrottled');
		const form = await event.request.formData();
		if (!checkPassword(String(form.get('password') ?? ''))) return failed(401, 'login', 'loginFailed');
		event.cookies.set(SESSION_COOKIE, createSession(), {
			path: '/',
			httpOnly: true,
			sameSite: 'strict',
			// auch über eine reine http-Adresse nutzbar (z. B. die sslip.io-Adresse von Coolify)
			secure: event.url.protocol === 'https:',
			maxAge: SESSION_SECONDS
		});
		return done('login');
	},

	logout: async ({ cookies }) => {
		cookies.delete(SESSION_COOKIE, { path: '/' });
		return done('login');
	},

	setActive: admin('status', (_event, form) => {
		setActive(form.get('active') === '1');
		return done('status');
	}),

	saveKey: admin('keys', (_event, form) => {
		const p = provider(form);
		const key = String(form.get('key') ?? '').trim();
		if (!p || !key || key.length > 500) return failed(400, 'keys', 'bad_input');
		setKey(p, key);
		if (p !== 'replicate') clearCatalog(p);
		return done(`key:${p}`);
	}),

	removeKey: admin('keys', (_event, form) => {
		const p = provider(form);
		if (!p) return failed(400, 'keys', 'bad_input');
		removeKey(p);
		return done(`key:${p}`);
	}),

	testKey: admin('keys', async (_event, form) => {
		const p = provider(form);
		const key = p && getKey(p);
		if (!p || !key) return failed(400, 'keys', 'no_key');
		const result = p === 'replicate' ? await testReplicateKey(key) : await testLlmKey(p, key);
		return result.ok
			? done(`key:${p}`, 'testOk', result.detail)
			: failed(400, `key:${p}`, 'testFailed', result.detail);
	}),

	saveChatModels: admin('chatModels', async (_event, form) => {
		const wanted = new Set(form.getAll('model').map(String));
		const { catalog, failed: unreachable } = await loadCatalog();
		// Ist ein Katalog gerade nicht erreichbar, bleiben die bisher freigegebenen Modelle dieses Anbieters erhalten.
		const kept = getChatModels().filter((m) => unreachable.includes(m.provider));
		setChatModels([...catalog, ...kept].filter((m) => wanted.has(chatModelKey(m))));
		return done('chatModels');
	}),

	addImageModel: admin('imageModels', async (_event, form) => {
		const id = String(form.get('id') ?? '').trim().replace(/^https:\/\/replicate\.com\//, '');
		if (!/^[\w.-]+\/[\w.-]+$/.test(id)) return failed(400, 'imageModels', 'badModelId');
		const key = getKey('replicate');
		if (!key) return failed(400, 'imageModels', 'needsKeyFirst');
		try {
			const model = await fetchModel(id, key);
			if (model.unsupported.length)
				return failed(400, 'imageModels', 'modelUnsupported', model.unsupported.join(', '));
			if (!model.fields.length) return failed(400, 'imageModels', 'modelNoFields');
			const models = getImageModels().filter((m) => m.id !== id);
			setImageModels([...models, { id, name: model.name, description: model.description.slice(0, 300) }]);
			return done('imageModels');
		} catch (e) {
			return failed(502, 'imageModels', 'upstream', e instanceof Error ? e.message : undefined);
		}
	}),

	removeImageModel: admin('imageModels', (_event, form) => {
		setImageModels(getImageModels().filter((m) => m.id !== form.get('id')));
		return done('imageModels');
	}),

	saveLimits: admin('limits', (_event, form) => {
		const limits = { ...DEFAULT_LIMITS };
		for (const name of Object.keys(limits) as (keyof Limits)[]) {
			const n = Math.round(Number(form.get(name)));
			if (!Number.isFinite(n) || n < 0 || n > 1_000_000) return failed(400, 'limits', 'bad_input');
			limits[name] = n;
		}
		limits.maxTokens = Math.max(100, limits.maxTokens);
		setLimits(limits);
		return done('limits');
	})
};
