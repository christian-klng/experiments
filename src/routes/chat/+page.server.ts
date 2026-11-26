import type { PageServerLoad } from './$types';
import { getChatModels } from '#lib/server/settings.ts';

export const load: PageServerLoad = () => ({ models: getChatModels() });
