/** Lecture de pages publiques : adresses internet seulement, taille et durée limitées. */
import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

const HEADERS = { 'User-Agent': 'EonoraGazette/1.0', 'Accept-Language': 'fr,en;q=0.8' };

const blocked = new BlockList();
for (const [net, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
    ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]] as const) blocked.addSubnet(net, bits, 'ipv4');
const publicV6 = new BlockList();
publicV6.addSubnet('2000::', 3, 'ipv6');

export function isPublicAddress(ip: string): boolean {
    const v4 = ip.replace(/^::ffff:/i, '');
    return isIP(v4) === 4 ? !blocked.check(v4, 'ipv4') : publicV6.check(ip, 'ipv6');
}

async function checkPublic(url: URL): Promise<void> {
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Adresse non prise en charge');
    const found = await lookup(url.hostname.replace(/^\[|\]$/g, ''), { all: true });
    if (!found.length || found.some((a) => !isPublicAddress(a.address))) throw new Error('Adresse privée refusée');
}

export interface Fetched { url: string; type: string; body: Uint8Array<ArrayBuffer> }

export async function grab(address: string, maxBytes = 3_000_000): Promise<Fetched> {
    let url = new URL(address.includes('://') ? address : `https://${address}`);
    const signal = AbortSignal.timeout(15_000);
    for (let hop = 0; hop < 6; hop++) {
        await checkPublic(url);
        const res = await fetch(url, { headers: HEADERS, redirect: 'manual', signal });
        const next = res.status >= 300 && res.status < 400 && res.headers.get('location');
        if (next) { url = new URL(next, url); continue; }
        if (!res.ok || !res.body) throw new Error(`Réponse ${res.status}`);
        const parts: Uint8Array[] = [];
        let size = 0;
        for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
            size += chunk.length;
            if (size > maxBytes) throw new Error('Page trop lourde');
            parts.push(chunk);
        }
        const body = new Uint8Array(size);
        parts.reduce((at, p) => { body.set(p, at); return at + p.length; }, 0);
        return { url: url.href, type: (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase(), body };
    }
    throw new Error('Trop de redirections');
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', ndash: '–', mdash: ',', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç' };
export const decode = (s: string): string => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, e: string) => {
    if (e[0] !== '#') return NAMED[e] ?? all;
    const code = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
});

/** Texte simple, sans balises ni espaces en trop. */
export const clean = (html: string): string =>
    decode(decode(html).replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

const absolute = (link: string, base: string): string => {
    try { const u = new URL(decode(link), base); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; }
};

export interface Page { title: string; description: string; site: string; image: string; images: string[]; feeds: string[]; text: string }

export async function readPage(url: string, body: Uint8Array<ArrayBuffer>): Promise<Page> {
    const meta: Record<string, string> = {}, feeds: string[] = [], images: string[] = [], paragraphs: string[] = [];
    let title = '';
    await new HTMLRewriter()
        .on('meta', { element(el) {
            const name = (el.getAttribute('property') || el.getAttribute('name') || '').toLowerCase(), content = el.getAttribute('content');
            if (name && content) meta[name] ??= content;
        } })
        .on('link[rel="alternate"]', { element(el) { if (/rss|atom/.test(el.getAttribute('type') || '')) feeds.push(el.getAttribute('href') || ''); } })
        .on('img', { element(el) { const src = el.getAttribute('src'); if (src && !src.startsWith('data:')) images.push(src); } })
        .on('head > title', { text(t) { title += t.text; } })
        .on('p', { element() { paragraphs.push(''); }, text(t) { paragraphs[paragraphs.length - 1] += t.text; } })
        .transform(new Response(body)).text();
    const picture = meta['og:image'] || meta['og:image:url'] || meta['twitter:image'];
    return {
        title: clean(meta['og:title'] || title),
        description: clean(meta['og:description'] || meta.description || ''),
        site: clean(meta['og:site_name'] || '') || new URL(url).hostname.replace(/^www\./, ''),
        image: picture ? absolute(picture, url) : '',
        images: images.map((i) => absolute(i, url)).filter(Boolean).slice(0, 12),
        feeds: feeds.map((f) => absolute(f, url)).filter(Boolean),
        text: paragraphs.map(clean).filter((p) => p.length > 60).join(' ').slice(0, 3000),
    };
}

export interface FeedItem { title: string; link: string; description: string; image: string; date: string; source: string }

/** Articles d'un fil RSS ou Atom. */
export function parseFeed(xml: string, source: string, base: string): FeedItem[] {
    const raw = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
    const attr = (tag: string, name: string) => decode(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)`, 'i').exec(tag)?.[1] ?? '');
    const items: FeedItem[] = [];
    for (const [, , block] of raw(xml).matchAll(/<(item|entry)[\s>]([\s\S]*?)<\/\1>/gi)) {
        const inside = (tag: string) => new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i').exec(block)?.[1] ?? '';
        const texts = ['description', 'summary', 'content:encoded', 'content'].map((t) => decode(inside(t)));
        const atom = [...block.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]).find((l) => attr(l, 'href') && /alternate|^$/.test(attr(l, 'rel')));
        const media = [...block.matchAll(/<(?:media:content|media:thumbnail|enclosure)\b[^>]*>/gi)].map((m) => m[0])
            .find((m) => attr(m, 'url') && !/video|audio/.test(attr(m, 'type') + attr(m, 'medium')));
        const shown = texts.map((t) => /<img[^>]+src=["'](https?:\/\/[^"']+)/i.exec(t)?.[1]).find(Boolean);
        const when = new Date(clean(inside('pubDate') || inside('published') || inside('updated') || inside('dc:date')));
        const item = {
            title: clean(inside('title')),
            link: absolute(clean(inside('link')) || (atom ? attr(atom, 'href') : '') || 'x:', base),
            description: texts.map(clean).sort((a, b) => b.length - a.length)[0].slice(0, 700),
            image: absolute(media ? attr(media, 'url') : shown || 'x:', base),
            date: Number.isNaN(when.getTime()) ? '' : when.toISOString(),
            source,
        };
        if (item.title && item.link) items.push(item);
    }
    return items;
}
