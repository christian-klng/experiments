import type { Handle } from '@sveltejs/kit/hooks';
import { SESSION_COOKIE, verifySession } from '#lib/server/auth.ts';

export const handle: Handle = async ({ event, resolve }) => {
	// Sprache: gespeicherte Wahl, sonst die Browser-Sprache
	const saved = event.cookies.get('lang');
	const browser = (event.request.headers.get('accept-language') ?? '').trim().toLowerCase();
	const lang = saved === 'de' || saved === 'en' ? saved : browser.startsWith('de') ? 'de' : 'en';
	event.locals.lang = lang;
	event.locals.admin = verifySession(event.cookies.get(SESSION_COOKIE));
	return resolve(event, { transformPageChunk: ({ html }) => html.replace('%lang%', lang) });
};
