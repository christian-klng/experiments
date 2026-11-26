import type { PageServerLoad } from './$types';
import { chatModelKey, getChatModels } from '#lib/server/settings.ts';

export const load: PageServerLoad = () => ({
	models: getChatModels().map((m) => ({ key: chatModelKey(m), name: m.name, provider: m.provider }))
});
