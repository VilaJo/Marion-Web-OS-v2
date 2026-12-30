/** Corbeille : rien n'est effacé tant que Marion ne vide pas elle-même. */
import { existsSync, mkdirSync, readdirSync, realpathSync, renameSync, rmSync } from 'node:fs';
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path';
import { db, Problem, ROOT } from './store';

const BIN = '.corbeille';

/** Chemin complet d'un élément supprimable : au moins un niveau sous un dossier de premier rang. */
function locate(path: string): string {
    const full = resolve(ROOT, path);
    const parts = relative(resolve(ROOT), full).split(sep);
    if (parts.length < 2 || parts[0] === '..' || parts.some((p) => p === BIN)) throw new Problem('Cet élément ne peut pas être supprimé.');
    if (!existsSync(full)) throw new Problem('Élément introuvable.', 404);
    const root = realpathSync(ROOT);
    if (!realpathSync(dirname(full)).startsWith(root + sep)) throw new Problem('Cet élément ne peut pas être supprimé.');
    return full;
}

export function trashPaths(kind: string, label: string, paths: string[]): number {
    const sources = paths.map(locate);
    const folder = join(BIN, crypto.randomUUID());
    mkdirSync(join(ROOT, folder), { recursive: true });
    sources.forEach((source, i) => {
        mkdirSync(join(ROOT, folder, String(i)));
        renameSync(source, join(ROOT, folder, String(i), basename(source)));
    });
    return Number(db.query('INSERT INTO trash (kind, label, folder, paths) VALUES (?, ?, ?, ?)')
        .run(kind, label, folder, JSON.stringify(paths)).lastInsertRowid);
}

/** Dépense : la fiche et son justificatif portent le même nom. */
export function filesNamed(folder: string, id: string): string[] {
    const dir = join(ROOT, folder);
    if (!existsSync(dir)) return [];
    return readdirSync(dir).filter((f) => basename(f, extname(f)) === id).map((f) => join(folder, f));
}

export function trashPayload(kind: string, label: string, payload: unknown): number {
    return Number(db.query('INSERT INTO trash (kind, label, payload) VALUES (?, ?, ?)').run(kind, label, JSON.stringify(payload)).lastInsertRowid);
}

export function listTrash() {
    return db.query('SELECT id, kind, label, payload, paths, deleted_at FROM trash ORDER BY id DESC LIMIT 300').all().map((r) => ({
        id: r.id, kind: r.kind, label: r.label, deletedAt: `${r.deleted_at.replace(' ', 'T')}Z`,
        payload: r.payload ? JSON.parse(r.payload) : null,
        from: r.paths ? dirname(JSON.parse(r.paths)[0]) : '',
    }));
}

function take(id: number) {
    const row = db.query('SELECT * FROM trash WHERE id = ?').get(id);
    if (!row) throw new Problem('Cet élément n’est plus dans la corbeille.', 404);
    return row;
}

/** Une place libre : « Nom », puis « Nom (2) »… */
function freePlace(path: string): string {
    const full = join(ROOT, path), ext = extname(path);
    for (let n = 1; ; n++) {
        const place = n === 1 ? full : `${full.slice(0, full.length - ext.length)} (${n})${ext}`;
        if (!existsSync(place)) return place;
    }
}

export function restoreFiles(id: number): void {
    const row = take(id);
    if (!row.folder) throw new Problem('Cet élément se restaure depuis l’app.');
    (JSON.parse(row.paths) as string[]).forEach((path, i) => {
        const place = freePlace(path);
        mkdirSync(dirname(place), { recursive: true });
        renameSync(join(ROOT, row.folder, String(i), basename(path)), place);
    });
    purge(id);
}

export function purge(id: number): void {
    const row = take(id);
    if (row.folder && dirname(row.folder) === BIN) rmSync(join(ROOT, row.folder), { recursive: true, force: true });
    db.query('DELETE FROM trash WHERE id = ?').run(id);
}
