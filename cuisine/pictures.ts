/** Images du garde-manger : copie locale allégée (outil « sips » de macOS) et couleurs principales. */
import { mkdirSync } from 'node:fs';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from './store';

export const FOLDER = join(ROOT, '.garde-manger');
mkdirSync(FOLDER, { recursive: true });

async function sips(...args: string[]): Promise<void> {
    if (await Bun.spawn(['/usr/bin/sips', ...args], { stdout: 'ignore', stderr: 'ignore' }).exited) throw new Error('Image illisible');
}

/** Pixels d'un BMP 24 ou 32 bits. */
export function bmpPixels(file: Uint8Array): [number, number, number][] {
    const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
    const start = view.getUint32(10, true), width = view.getInt32(18, true), height = Math.abs(view.getInt32(22, true));
    const bytes = view.getUint16(28, true) / 8, row = Math.ceil((width * bytes) / 4) * 4;
    if (bytes < 3) throw new Error('Image illisible');
    const out: [number, number, number][] = [];
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const at = start + y * row + x * bytes;
        out.push([file[at + 2], file[at + 1], file[at]]);
    }
    return out;
}

/** Couleurs marquantes et bien distinctes, les plus vives d'abord. */
export function mainColors(pixels: [number, number, number][], count = 5): string[] {
    const boxes = new Map<number, number[]>();
    for (const [r, g, b] of pixels) {
        const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5), box = boxes.get(key) ?? [0, 0, 0, 0];
        box[0] += r; box[1] += g; box[2] += b; box[3]++;
        boxes.set(key, box);
    }
    const ranked = [...boxes.values()].map(([r, g, b, n]) => [r / n, g / n, b / n, n])
        .sort((a, b) => score(b) - score(a));
    const kept: number[][] = [];
    for (const gap of [90, 55, 30]) for (const c of ranked) {
        if (kept.length < count && kept.every((k) => Math.hypot(k[0] - c[0], k[1] - c[1], k[2] - c[2]) > gap)) kept.push(c);
    }
    return kept.map((c) => `#${c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`);
}
const score = ([r, g, b, n]: number[]) => Math.sqrt(n) * (25 + Math.max(r, g, b) - Math.min(r, g, b));

/** Noms français des couleurs, pour les retrouver en les tapant. */
export function colorWords(colors: string[]): string[] {
    return [...new Set(colors.map((hex) => {
        const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
        const max = Math.max(r, g, b), min = Math.min(r, g, b), light = (max + min) / 2, d = max - min;
        const sat = d === 0 ? 0 : d / (1 - Math.abs(2 * light - 1));
        const hue = d === 0 ? 0 : (60 * (max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d) + 360) % 360;
        if (light < 0.14) return 'noir';
        if (light > 0.93) return 'blanc';
        if (sat < 0.14) return 'gris';
        if (hue < 15 || hue >= 340) return light > 0.68 ? 'rose' : 'rouge';
        if (hue < 42) return light < 0.38 ? 'marron' : light > 0.78 ? 'beige' : 'orange';
        if (hue < 68) return 'jaune';
        if (hue < 160) return 'vert';
        if (hue < 195) return 'turquoise';
        if (hue < 255) return 'bleu';
        return hue < 290 ? 'violet' : 'rose';
    }))];
}

/** Enregistre une copie JPEG de 1200 px au plus. */
export async function savePicture(body: Uint8Array<ArrayBuffer> | ArrayBuffer): Promise<{ image: string; colors: string[] }> {
    if (body.byteLength < 3000) throw new Error('Image trop petite');
    const dir = await mkdtemp(join(tmpdir(), 'eonora-')), source = join(dir, 'source'), small = join(dir, 'small.bmp');
    try {
        await Bun.write(source, body);
        const image = `${crypto.randomUUID().replaceAll('-', '')}.jpg`, target = join(FOLDER, image);
        await sips('-s', 'format', 'jpeg', '-s', 'formatOptions', '80', '-Z', '1200', source, '--out', target);
        await stat(target);
        await sips('-s', 'format', 'bmp', '-z', '48', '48', target, '--out', small);
        return { image, colors: mainColors(bmpPixels(await readFile(small))) };
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
}
