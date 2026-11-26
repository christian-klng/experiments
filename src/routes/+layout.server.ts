import type { LayoutServerLoad } from './$types';
import { isActive } from '#lib/server/settings.ts';

export const load: LayoutServerLoad = ({ locals }) => ({
	lang: locals.lang,
	active: isActive()
});
