import type { PageServerLoad } from './$types';
import { getImageModels } from '#lib/server/settings.ts';

export const load: PageServerLoad = () => ({ models: getImageModels() });
