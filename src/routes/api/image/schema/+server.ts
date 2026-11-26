import type { RequestHandler } from './$types';
import { errorResponse } from '#lib/server/guard.ts';
import { fetchModel } from '#lib/server/replicate.ts';
import { getImageModels, getKey } from '#lib/server/settings.ts';

/** Formularfelder eines freigegebenen Bildmodells, direkt aus dessen Schema bei Replicate. */
export const GET: RequestHandler = async ({ url }) => {
	const id = url.searchParams.get('model');
	if (!getImageModels().some((m) => m.id === id)) return errorResponse('bad_model', 400);
	const key = getKey('replicate');
	if (!key) return errorResponse('no_key', 503);
	try {
		const model = await fetchModel(id!, key);
		return Response.json({ fields: model.fields });
	} catch (e) {
		return errorResponse('upstream', 502, e instanceof Error ? e.message : undefined);
	}
};
