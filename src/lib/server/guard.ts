import type { RequestEvent } from '@sveltejs/kit';
import { hit } from './ratelimit.ts';
import { getKey, getLimits, isActive, usageToday, type Provider, type UsageKind } from './settings.ts';

export type ErrorCode =
	| 'inactive'
	| 'no_key'
	| 'rate_ip'
	| 'rate_day'
	| 'bad_model'
	| 'bad_input'
	| 'upstream'
	| 'not_found';

export function errorResponse(code: ErrorCode, status: number, detail?: string) {
	return Response.json({ error: code, detail }, { status });
}

export function clientIp(event: RequestEvent) {
	try {
		return event.getClientAddress();
	} catch {
		return 'unknown';
	}
}

/** Prüft vor jedem kostenpflichtigen Aufruf: App aktiv, Schlüssel vorhanden, Limits eingehalten. */
export function guard(
	event: RequestEvent,
	kind: UsageKind,
	provider: Provider
): { error: Response } | { key: string } {
	if (!isActive()) return { error: errorResponse('inactive', 503) };
	const key = getKey(provider);
	if (!key) return { error: errorResponse('no_key', 503) };
	const limits = getLimits();
	if (usageToday(kind) >= (kind === 'chat' ? limits.chatDay : limits.imageDay)) {
		return { error: errorResponse('rate_day', 429) };
	}
	const perHour = kind === 'chat' ? limits.chatIpHour : limits.imageIpHour;
	if (!hit(`${kind}:${clientIp(event)}`, perHour, 60 * 60 * 1000)) {
		return { error: errorResponse('rate_ip', 429) };
	}
	return { key };
}
