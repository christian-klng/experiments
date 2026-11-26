import type { RequestHandler } from './$types';
import { errorResponse } from '#lib/server/guard.ts';
import { getPrediction, isOwnPrediction } from '#lib/server/replicate.ts';
import { getKey } from '#lib/server/settings.ts';

export const GET: RequestHandler = async ({ params }) => {
	// Nur Vorhersagen, die diese App selbst gestartet hat
	if (!isOwnPrediction(params.id)) return errorResponse('not_found', 404);
	const key = getKey('replicate');
	if (!key) return errorResponse('no_key', 503);
	try {
		return Response.json(await getPrediction(params.id, key));
	} catch (e) {
		return errorResponse('upstream', 502, e instanceof Error ? e.message : undefined);
	}
};
