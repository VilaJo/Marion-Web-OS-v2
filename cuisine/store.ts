/** Base de l'app (marion.db) : documents, trouvailles, gazettes, préparations. */
import { Database } from 'bun:sqlite';
import { join } from 'node:path';

const { DATA_PATH } = process.env;
if (!DATA_PATH) throw new Error('DATA_PATH manquant');
export const ROOT: string = DATA_PATH;

export const db = new Database(join(ROOT, 'marion.db'));
db.exec(`
PRAGMA busy_timeout = 8000;
CREATE TABLE IF NOT EXISTS app_docs (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS trash (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, label TEXT NOT NULL,
    payload TEXT, folder TEXT, paths TEXT, deleted_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS finds (id TEXT PRIMARY KEY, data TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS gazettes (day TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS night_items (id TEXT PRIMARY KEY, day TEXT NOT NULL, ref TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'todo', data TEXT NOT NULL);
`);

export function getDoc<T>(key: string, fallback: T): T {
    const row = db.query('SELECT value FROM app_docs WHERE key = ?').get(key);
    return row ? JSON.parse(row.value) : fallback;
}

export function putDoc(key: string, value: unknown): void {
    db.query(`INSERT INTO app_docs (key, value) VALUES (?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`).run(key, JSON.stringify(value));
}

/** Jour local AAAA-MM-JJ. */
export function isoDay(d = new Date()): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const daysAgo = (n: number): string => { const d = new Date(); d.setDate(d.getDate() - n); return isoDay(d); };

/** Erreur dont le message est destiné à Marion. */
export class Problem extends Error {
    constructor(message: string, readonly status = 400) { super(message); }
}
