import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { config } from './config.ts';

function secretKey() {
	if (config.appSecret.length < 16) throw new Error('APP_SECRET fehlt oder ist zu kurz (mindestens 16 Zeichen).');
	return createHash('sha256').update(config.appSecret).digest();
}

/** AES-256-GCM, Ergebnis: base64(iv | tag | ciphertext) */
export function encrypt(text: string) {
	const iv = randomBytes(12);
	const cipher = createCipheriv('aes-256-gcm', secretKey(), iv);
	const ct = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
	return Buffer.concat([iv, cipher.getAuthTag(), ct]).toString('base64');
}

export function decrypt(payload: string) {
	const raw = Buffer.from(payload, 'base64');
	const decipher = createDecipheriv('aes-256-gcm', secretKey(), raw.subarray(0, 12));
	decipher.setAuthTag(raw.subarray(12, 28));
	return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
}

export function sign(value: string) {
	return createHmac('sha256', secretKey()).update(value).digest('base64url');
}

/** Vergleich ohne Zeitunterschiede, auch bei unterschiedlicher Länge */
export function safeEqual(a: string, b: string) {
	const ha = createHash('sha256').update(a).digest();
	const hb = createHash('sha256').update(b).digest();
	return timingSafeEqual(ha, hb);
}
