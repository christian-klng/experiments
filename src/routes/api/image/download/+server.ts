import type { RequestHandler } from './$types';
import { errorResponse } from '#lib/server/guard.ts';

const EXTENSIONS: Record<string, string> = {
	'image/png': 'png',
	'image/jpeg': 'jpg',
	'image/webp': 'webp',
	'image/gif': 'gif',
	'image/avif': 'avif'
};

/** Reicht ein erzeugtes Bild als Download durch. Ein direkter Link würde das Bild nur im Browser öffnen,
    weil es von einer anderen Adresse kommt. Erlaubt sind ausschließlich Bild-Adressen von Replicate. */
export const GET: RequestHandler = async ({ url }) => {
	let target: URL;
	try {
		target = new URL(url.searchParams.get('url') ?? '');
	} catch {
		return errorResponse('bad_input', 400);
	}
	const host = target.hostname;
	if (target.protocol !== 'https:' || !(host === 'replicate.delivery' || host.endsWith('.replicate.delivery'))) {
		return errorResponse('bad_input', 400);
	}
	try {
		const upstream = await fetch(target, { redirect: 'error', signal: AbortSignal.timeout(30000) });
		const type = (upstream.headers.get('content-type') ?? '').split(';')[0].trim();
		if (!upstream.ok || !upstream.body || !EXTENSIONS[type]) return errorResponse('not_found', 404);
		const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
		const headers = new Headers({
			'Content-Type': type,
			'Content-Disposition': `attachment; filename="experimente-${stamp}.${EXTENSIONS[type]}"`,
			'Cache-Control': 'private, no-store'
		});
		const length = upstream.headers.get('content-length');
		if (length) headers.set('Content-Length', length);
		return new Response(upstream.body, { headers });
	} catch (e) {
		return errorResponse('upstream', 502, e instanceof Error ? e.message : undefined);
	}
};
