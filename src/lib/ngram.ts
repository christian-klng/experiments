/* Statistisches Sprachmodell aus Wort-n-Grammen. Läuft vollständig im Browser.
   Übernommen aus dem Folien-Baustein core/ngram.js:
   Für n = 1 bis 5 zählt das Modell, welches Wort wie oft auf welche Folge von n − 1 Wörtern folgt.
   Beim Erzeugen zieht es Wort für Wort gewichtet zufällig aus den gezählten Fortsetzungen.
   Kennt der Text einen Kontext nicht, rechnet es mit einem Wort weniger weiter (Backoff). */

const SEP = '\u0001';
export const MAX_N = 5;
const END = /^[.!?…]+$/;
const PUNCT = /^[.!?…,;:]+$/;
const TOKEN = /[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*|[.!?…]+|[,;:]/gu;

export const isEnd = (t: string) => END.test(t);
export const isPunct = (t: string) => PUNCT.test(t);

export type NgramErrorCode = 'noDocx' | 'packed' | 'docxEmpty' | 'docEmpty' | 'format';
export class NgramError extends Error {
	code: NgramErrorCode;
	constructor(code: NgramErrorCode) {
		super(code);
		this.code = code;
	}
}

type Dist = Map<string, number>;
export type Model = {
	orders: Map<string, Dist>[];
	surface: Map<string, string>;
	words: number;
	vocab: number;
	hasEnd: boolean;
};

/* ---------- Text aus Dateien ---------- */
function decodeText(buf: ArrayBuffer) {
	try {
		return new TextDecoder('utf-8', { fatal: true }).decode(buf);
	} catch {
		return new TextDecoder('windows-1252').decode(buf);
	}
}

function stripMarkdown(t: string) {
	return t
		.replace(/```[\s\S]*?```/g, ' ')
		.replace(/`[^`]*`/g, ' ')
		.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/<[^>]+>/g, ' ')
		.replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
		.replace(/(\*\*|__|\*|_|~~)(?=\S)([^*_~]+?)\1/g, '$2');
}

// DOCX ist ein ZIP-Archiv. Gelesen wird nur word/document.xml.
async function unzipEntry(buf: ArrayBuffer, wanted: string) {
	const dv = new DataView(buf);
	let eocd = -1;
	for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
		if (dv.getUint32(i, true) === 0x06054b50) {
			eocd = i;
			break;
		}
	}
	if (eocd < 0) throw new NgramError('noDocx');
	const count = dv.getUint16(eocd + 10, true);
	let p = dv.getUint32(eocd + 16, true);
	const dec = new TextDecoder();
	for (let n = 0; n < count; n++) {
		if (dv.getUint32(p, true) !== 0x02014b50) break;
		const method = dv.getUint16(p + 10, true);
		const size = dv.getUint32(p + 20, true);
		const nameLen = dv.getUint16(p + 28, true);
		const extraLen = dv.getUint16(p + 30, true);
		const commentLen = dv.getUint16(p + 32, true);
		const local = dv.getUint32(p + 42, true);
		const name = dec.decode(new Uint8Array(buf, p + 46, nameLen));
		if (name === wanted) {
			const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
			const data = new Uint8Array(buf, start, size);
			if (method === 0) return dec.decode(data);
			if (method !== 8 || typeof DecompressionStream === 'undefined') throw new NgramError('packed');
			const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
			return await new Response(stream).text();
		}
		p += 46 + nameLen + extraLen + commentLen;
	}
	throw new NgramError('docxEmpty');
}

async function docxText(buf: ArrayBuffer) {
	const xml = await unzipEntry(buf, 'word/document.xml');
	const doc = new DOMParser().parseFromString(xml, 'application/xml');
	const paras: string[] = [];
	for (const p of doc.getElementsByTagNameNS('*', 'p')) {
		let s = '';
		for (const el of p.getElementsByTagNameNS('*', '*')) {
			if (el.localName === 't') s += el.textContent;
			else if (el.localName === 'tab' || el.localName === 'br') s += ' ';
		}
		if (s.trim()) paras.push(s);
	}
	if (!paras.length) throw new NgramError('docxEmpty');
	return paras.join('\n');
}

// Altes Word-Format: Text liegt als 8-Bit- oder 16-Bit-Zeichen im Binärformat.
// Gesucht werden zusammenhängende Läufe lesbarer Zeichen, die wie Fließtext aussehen.
function docText(buf: ArrayBuffer) {
	const b = new Uint8Array(buf);
	const extra16 = new Set([0x2013, 0x2014, 0x2018, 0x2019, 0x201a, 0x201c, 0x201d, 0x201e, 0x2026, 0x20ac]);
	const ok16 = (c: number) =>
		c === 9 || c === 13 || (c >= 32 && c < 127) || (c >= 0xa0 && c <= 0x17f) || extra16.has(c);
	const ok8 = (c: number) => c === 9 || c === 13 || (c >= 32 && c < 127) || c >= 0x80;
	const looksLikeText = (s: string) => {
		const letters = (s.match(/\p{L}/gu) || []).length;
		return s.length >= 20 && (s.match(/ /g) || []).length >= 3 && letters / s.length > 0.6;
	};
	const runs16: string[] = [];
	for (const offset of [0, 1]) {
		let cur = '';
		for (let i = offset; i + 1 < b.length; i += 2) {
			const c = b[i] | (b[i + 1] << 8);
			if (ok16(c)) cur += c === 13 ? '\n' : String.fromCharCode(c);
			else {
				if (looksLikeText(cur)) runs16.push(cur);
				cur = '';
			}
		}
		if (looksLikeText(cur)) runs16.push(cur);
	}
	const runs8: string[] = [];
	const cp1252 = new TextDecoder('windows-1252');
	let start = -1;
	for (let i = 0; i <= b.length; i++) {
		if (i < b.length && ok8(b[i])) {
			if (start < 0) start = i;
			continue;
		}
		if (start >= 0) {
			const s = cp1252.decode(b.subarray(start, i)).replace(/\r/g, '\n');
			if (looksLikeText(s)) runs8.push(s);
			start = -1;
		}
	}
	const score = (runs: string[]) => runs.reduce((n, s) => n + (s.match(/\p{L}/gu) || []).length, 0);
	const best = score(runs16) >= score(runs8) ? runs16 : runs8;
	if (!best.length) throw new NgramError('docEmpty');
	return best.join('\n');
}

export async function readFile(file: File) {
	const ext = (file.name.split('.').pop() || '').toLowerCase();
	const buf = await file.arrayBuffer();
	if (ext === 'docx') return docxText(buf);
	if (ext === 'doc') return docText(buf);
	if (ext === 'md' || ext === 'markdown') return stripMarkdown(decodeText(buf));
	if (ext === 'txt' || ext === 'text' || file.type.startsWith('text/')) return decodeText(buf);
	throw new NgramError('format');
}

/* ---------- Modell ---------- */
export function tokenize(text: string) {
	return (text.normalize('NFC').match(TOKEN) || []).map((t) => (/^…|^\.{2,}/.test(t) ? '…' : t));
}

export function buildModel(text: string): Model {
	const tokens = tokenize(text);
	const lower = tokens.map((t) => t.toLowerCase());
	const forms = new Map<string, Dist>(); // kleingeschrieben → Schreibweise → Anzahl, ohne Satzanfänge
	const startForms = new Map<string, Dist>(); // dasselbe nur für Wörter am Satzanfang
	const orders: Map<string, Dist>[] = []; // orders[k]: Kontext aus k Wörtern → nächstes Wort → Anzahl
	for (let k = 0; k < MAX_N; k++) orders.push(new Map());
	let words = 0;
	for (let i = 0; i < tokens.length; i++) {
		const w = lower[i];
		const atStart = i === 0 || END.test(lower[i - 1]);
		const bucket = atStart ? startForms : forms;
		let f = bucket.get(w);
		if (!f) bucket.set(w, (f = new Map()));
		f.set(tokens[i], (f.get(tokens[i]) || 0) + 1);
		if (!PUNCT.test(w)) words++;
		for (let k = 0; k < MAX_N && i - k >= 0; k++) {
			const key = lower.slice(i - k, i).join(SEP);
			let m = orders[k].get(key);
			if (!m) orders[k].set(key, (m = new Map()));
			m.set(w, (m.get(w) || 0) + 1);
		}
	}
	// Schreibweise aus der Satzmitte bevorzugen, sonst die vom Satzanfang
	for (const [w, f] of startForms) if (!forms.has(w)) forms.set(w, f);
	const surface = new Map<string, string>();
	for (const [w, f] of forms) {
		let best = w;
		let n = -1;
		for (const [s, c] of f)
			if (c > n || (c === n && s < best)) {
				best = s;
				n = c;
			}
		surface.set(w, best);
	}
	const vocab = [...forms.keys()].filter((w) => !PUNCT.test(w)).length;
	const hasEnd = orders[1].has('.') || orders[1].has('!') || orders[1].has('?');
	return { orders, surface, words, vocab, hasEnd };
}

function pick(dist: Dist) {
	let total = 0;
	for (const c of dist.values()) total += c;
	let r = Math.random() * total;
	for (const [w, c] of dist) {
		r -= c;
		if (r < 0) return w;
	}
	return dist.keys().next().value as string;
}

export type FirstStep = { k: number; want: number; context: string[]; dist: Dist };

export function generate(model: Model, promptText: string, n: number, maxWords: number) {
	const prompt = tokenize(promptText).map((t) => t.toLowerCase());
	// Ohne Eingabe beginnt das Modell wie nach einem Satzende.
	const history = prompt.length ? prompt.slice() : model.hasEnd ? ['.'] : [];
	const out: string[] = [];
	let first: FirstStep | null = null;
	let backoffs = 0;
	let words = 0;
	for (let step = 0; step < maxWords * 2 && words < maxWords; step++) {
		const want = Math.min(n - 1, history.length);
		let k = want;
		let dist: Dist | undefined;
		for (; k >= 0; k--) {
			dist = model.orders[k].get(history.slice(history.length - k).join(SEP));
			if (dist) break;
		}
		if (!dist) break;
		if (k < want) backoffs++;
		if (!first) first = { k, want, context: history.slice(history.length - k), dist };
		const w = pick(dist);
		out.push(w);
		history.push(w);
		if (!PUNCT.test(w)) words++;
		if (END.test(w) && words >= 6) break;
	}
	return { prompt, out, first, backoffs, words };
}

/* ---------- Ausgabe ---------- */
export function joinTokens(lowerTokens: string[], model: Model | null, startsSentence: boolean) {
	let s = '';
	let capital = startsSentence;
	for (const w of lowerTokens) {
		let t = (model && model.surface.get(w)) || w;
		if (PUNCT.test(t)) {
			s += t;
			capital = END.test(t);
			continue;
		}
		if (capital) t = t.charAt(0).toUpperCase() + t.slice(1);
		s += (s ? ' ' : '') + t;
		capital = false;
	}
	return s;
}
