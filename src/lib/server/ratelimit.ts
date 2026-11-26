// Einfaches Limit im Arbeitsspeicher (ein Container, kein gemeinsamer Zustand nötig).
const hits = new Map<string, number[]>();

/** Zählt einen Zugriff und meldet, ob er innerhalb des Limits liegt. */
export function hit(key: string, max: number, windowMs: number) {
	const now = Date.now();
	const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
	if (list.length >= max) {
		hits.set(key, list);
		return false;
	}
	list.push(now);
	hits.set(key, list);
	if (hits.size > 20000) {
		for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
	}
	return true;
}
