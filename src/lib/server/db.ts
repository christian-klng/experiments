import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.ts';

let db: DatabaseSync | null = null;

export function getDb() {
	if (!db) {
		mkdirSync(config.dataDir, { recursive: true });
		db = new DatabaseSync(join(config.dataDir, 'experimente.db'));
		db.exec(`
			PRAGMA journal_mode = WAL;
			CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
			CREATE TABLE IF NOT EXISTS usage (
				day TEXT NOT NULL, kind TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0,
				PRIMARY KEY (day, kind)
			);
		`);
	}
	return db;
}
