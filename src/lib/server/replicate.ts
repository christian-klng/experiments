import { config } from './config.ts';
import { upstreamErrorMessage } from './llm.ts';

export type Field = {
	name: string;
	type: 'text' | 'textarea' | 'number' | 'integer' | 'boolean' | 'select';
	title: string;
	description: string;
	required: boolean;
	default?: string | number | boolean;
	min?: number;
	max?: number;
	options?: (string | number)[];
};

export type ReplicateModel = {
	id: string;
	name: string;
	description: string;
	versionId: string | null;
	fields: Field[];
	/** Pflichtfelder, die diese App nicht anbieten kann (z. B. Bild-Uploads) */
	unsupported: string[];
};

export class ReplicateError extends Error {
	status: number;
	constructor(status: number, message: string) {
		super(message);
		this.status = status;
	}
}

async function call(path: string, key: string, init: RequestInit = {}) {
	const res = await fetch(`${config.replicateApi}${path}`, {
		...init,
		headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...init.headers },
		signal: AbortSignal.timeout(30000)
	});
	const text = await res.text();
	if (!res.ok) throw new ReplicateError(res.status, upstreamErrorMessage(text, res.status));
	return JSON.parse(text);
}

export async function testReplicateKey(key: string) {
	try {
		const a = await call('/account', key);
		return { ok: true, detail: `${a.username ?? a.name ?? 'Replicate'} (${a.type ?? 'account'})` };
	} catch (e) {
		return { ok: false, detail: e instanceof Error ? e.message : String(e) };
	}
}

/** Baut aus dem OpenAPI-Schema des Modells (components.schemas.Input) die Formularfelder. */
export function toFields(openapi: any): { fields: Field[]; unsupported: string[] } {
	const schemas = openapi?.components?.schemas ?? {};
	const input = schemas.Input;
	const fields: Field[] = [];
	const unsupported: string[] = [];
	if (!input?.properties) return { fields, unsupported };
	const required = new Set<string>(input.required ?? []);
	const resolve = (p: any) => {
		const ref: string | undefined = p?.$ref ?? p?.allOf?.[0]?.$ref;
		return ref ? { ...(schemas[ref.split('/').pop()!] ?? {}), ...p } : p;
	};
	const entries = Object.entries<any>(input.properties).sort(
		(a, b) => (a[1]['x-order'] ?? 999) - (b[1]['x-order'] ?? 999)
	);
	for (const [name, raw] of entries) {
		let def = resolve(raw);
		if (!def.type && !def.enum && Array.isArray(def.anyOf)) {
			const alt = def.anyOf.map(resolve).find((a: any) => a.type !== 'null');
			if (alt) def = { ...alt, ...def };
		}
		const base = {
			name,
			title: pretty(String(def.title ?? name)),
			description: String(def.description ?? ''),
			required: required.has(name)
		};
		const skip = () => {
			if (base.required) unsupported.push(name);
		};
		if (def.format === 'uri' || def.type === 'array' || def.type === 'object') {
			skip();
		} else if (Array.isArray(def.enum)) {
			// Optionen wie "match_input_image" beziehen sich auf ein Eingangsbild, das diese App nicht anbietet.
			const options = def.enum.filter((o: unknown) => !NEEDS_IMAGE.test(String(o)));
			if (!options.length) {
				skip();
				continue;
			}
			fields.push({
				...base,
				type: 'select',
				options,
				default: options.includes(def.default) ? def.default : undefined
			});
		} else if (def.type === 'boolean') {
			fields.push({ ...base, type: 'boolean', default: Boolean(def.default) });
		} else if (def.type === 'integer' || def.type === 'number') {
			fields.push({
				...base,
				type: def.type,
				default: typeof def.default === 'number' ? def.default : undefined,
				min: typeof def.minimum === 'number' ? def.minimum : undefined,
				max: typeof def.maximum === 'number' ? def.maximum : undefined
			});
		} else if (def.type === 'string') {
			fields.push({
				...base,
				type: /prompt/i.test(name) ? 'textarea' : 'text',
				default: typeof def.default === 'string' ? def.default : undefined
			});
		} else {
			skip();
		}
	}
	return { fields, unsupported };
}

const NEEDS_IMAGE = /match[\s_-]*(input|source|image)/i;

/** aspect_ratio → Aspect ratio */
function pretty(title: string) {
	const s = title.replace(/_/g, ' ').trim();
	return s.charAt(0).toUpperCase() + s.slice(1);
}

const modelCache = new Map<string, { at: number; model: ReplicateModel }>();

/** Modell mit Eingabe-Schema von Replicate holen, eine Stunde zwischengespeichert. */
export async function fetchModel(id: string, key: string): Promise<ReplicateModel> {
	const hitCache = modelCache.get(id);
	if (hitCache && Date.now() - hitCache.at < 60 * 60 * 1000) return hitCache.model;
	const m = await call(`/models/${id}`, key);
	const { fields, unsupported } = toFields(m.latest_version?.openapi_schema);
	const model: ReplicateModel = {
		id,
		name: String(m.name ?? id),
		description: String(m.description ?? ''),
		versionId: m.latest_version?.id ?? null,
		fields,
		unsupported
	};
	modelCache.set(id, { at: Date.now(), model });
	return model;
}

/** Übernimmt nur Felder aus dem Schema und bringt sie in den richtigen Typ. */
export function cleanInput(fields: Field[], raw: Record<string, unknown>) {
	const input: Record<string, unknown> = {};
	for (const f of fields) {
		const v = raw?.[f.name];
		if (v === undefined || v === null || v === '') continue;
		if (f.type === 'boolean') input[f.name] = v === true || v === 'true';
		else if (f.type === 'integer' || f.type === 'number') {
			let n = Number(v);
			if (!Number.isFinite(n)) continue;
			if (f.type === 'integer') n = Math.round(n);
			if (f.min !== undefined) n = Math.max(f.min, n);
			if (f.max !== undefined) n = Math.min(f.max, n);
			input[f.name] = n;
		} else if (f.type === 'select') {
			const opt = f.options?.find((o) => String(o) === String(v));
			if (opt !== undefined) input[f.name] = opt;
		} else input[f.name] = String(v).slice(0, 4000);
	}
	return input;
}

const ownPredictions = new Set<string>();

export async function createPrediction(model: ReplicateModel, input: Record<string, unknown>, key: string) {
	let p: any;
	try {
		p = await call(`/models/${model.id}/predictions`, key, {
			method: 'POST',
			body: JSON.stringify({ input })
		});
	} catch (e) {
		// Nur offizielle Modelle haben diesen Endpunkt, alle anderen laufen über ihre Version.
		if (!(e instanceof ReplicateError) || e.status !== 404 || !model.versionId) throw e;
		p = await call('/predictions', key, {
			method: 'POST',
			body: JSON.stringify({ version: model.versionId, input })
		});
	}
	ownPredictions.add(p.id);
	if (ownPredictions.size > 5000) ownPredictions.delete(ownPredictions.values().next().value!);
	return { id: String(p.id), status: String(p.status) };
}

export const isOwnPrediction = (id: string) => ownPredictions.has(id);

export async function getPrediction(id: string, key: string) {
	const p = await call(`/predictions/${id}`, key);
	const out = Array.isArray(p.output) ? p.output : p.output ? [p.output] : [];
	return {
		status: String(p.status),
		images: out.filter((u: unknown) => typeof u === 'string' && /^https:\/\//.test(u)) as string[],
		error: p.error ? String(p.error).slice(0, 300) : null
	};
}
