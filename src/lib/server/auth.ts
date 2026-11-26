import { config } from './config.ts';
import { safeEqual, sign } from './crypto.ts';

export const SESSION_COOKIE = 'admin_session';
export const SESSION_SECONDS = 60 * 60 * 12;

export function checkPassword(password: string) {
	return config.configured && safeEqual(password, config.adminPassword);
}

export function createSession() {
	const exp = Date.now() + SESSION_SECONDS * 1000;
	return `${exp}.${sign(`session:${exp}`)}`;
}

export function verifySession(cookie: string | undefined) {
	if (!cookie || !config.configured) return false;
	const [exp, sig] = cookie.split('.');
	if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
	return safeEqual(sig, sign(`session:${exp}`));
}
