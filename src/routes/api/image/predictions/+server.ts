import type { RequestHandler } from './$types';
import { errorResponse, guard } from '#lib/server/guard.ts';
import { cleanInput, createPrediction, fetchModel } from '#lib/server/replicate.ts';
import { countUsage, getImageModels } from '#lib/server/settings.ts';

export const POST: RequestHandler = async (event) => {
	const body = await event.request.json().catch(() => null);
	if (!getImageModels().some((m) => m.id === body?.model)) return errorResponse('bad_model', 400);
	if (!body.input || typeof body.input !== 'object') return errorResponse('bad_input', 400);

	const g = guard(event, 'image', 'replicate');
	if ('error' in g) return g.error;
	try {
		const model = await fetchModel(body.model, g.key);
		const input = cleanInput(model.fields, body.input);
		const missing = model.fields.filter((f) => f.required && input[f.name] === undefined);
		if (missing.length) return errorResponse('bad_input', 400, missing.map((f) => f.name).join(', '));
		const prediction = await createPrediction(model, input, g.key);
		countUsage('image');
		return Response.json(prediction);
	} catch (e) {
		return errorResponse('upstream', 502, e instanceof Error ? e.message : undefined);
	}
};
