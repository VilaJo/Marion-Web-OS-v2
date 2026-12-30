/** Dessine toutes les icônes de l'app à partir du logo : bun scripts/brand-icons.tsx (playwright requis). */
import { renderToStaticMarkup } from 'react-dom/server.browser';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { Bun as Chausson } from '../components/chausson/art';
import { Mark, Wordmark } from '../components/chausson/Logo';

const out = new URL('../public', import.meta.url).pathname;
const sized = (el: React.ReactElement, x: number, y: number, w: number, h: number) =>
    renderToStaticMarkup(el).replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" x="${x}" y="${y}" width="${w}" height="${h}" overflow="visible" `);

/** radius et inset en unités de 1024. */
const icon = (radius: number, inset = 0) => {
    const w = 1024 - inset * 2, squares = Array.from({ length: 8 }, (_, i) => `<path fill="#F2A5A0" d="M${i * 128} 832h64v192h-64z"/><path fill="#E66A64" d="M${i * 128} 832h64v64h-64zM${i * 128} 960h64v64h-64z"/>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><svg x="${inset}" y="${inset}" width="${w}" height="${w}" viewBox="0 0 1024 1024"><clipPath id="r"><rect width="1024" height="1024" rx="${radius}"/></clipPath><g clip-path="url(#r)"><path fill="#D42A3C" d="M0 0h1024v1024H0z"/><path fill="#fff" d="M0 832h1024v192H0z"/><path fill="#F2A5A0" d="M0 832h1024v64H0zM0 960h1024v64H0z"/>${squares}${sized(<Chausson hat="coeur" slippers="#FFC857" />, 132, 150, 760, 722)}</g></svg></svg>`;
};
const exe = process.env.CHROMIUM;
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
const page = await browser.newPage();
const shoot = async (html: string, w: number, h: number, path: string) => {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<style>body{margin:0;height:${h}px;overflow:hidden}body>svg{display:block;width:${w}px;height:${h}px}</style>${html}`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path, omitBackground: true });
};

const mark = sized(<Mark />, 0, 0, 200, 156).replace(/viewBox="[^"]*"/, 'viewBox="0 -30 200 200"').replace(/ (x|y|width|height)="\d+"/g, (m, k, at) => (at < 220 ? '' : m));
await shoot(mark, 256, 256, `${out}/logo-chochonade.png`);
await shoot(icon(228, 100), 1024, 1024, `${out}/logo-chochonade-appicon.png`);
for (const file of readdirSync(`${out}/icons`).filter((f) => f.endsWith('.png'))) {
    const size = Number(/(\d+)x/.exec(file)![1]), full = [152, 167, 180, 192, 512].includes(size);
    const svg = size <= 32 ? mark : icon(full ? 0 : 228);
    await shoot(svg, size, size, `${out}/icons/${file}`);
    writeFileSync(`${out}/icons/${file.replace('.png', '.svg')}`, svg);
}
const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8');
const nameCss = css.match(/^\.chausson-nom.*$/gm)!.join('');
for (const file of readdirSync(`${out}/splash`).filter((f) => f.endsWith('.png'))) {
    const [w, h] = /(\d+)x(\d+)/.exec(file)!.slice(1).map(Number);
    await shoot(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caprasimo&display=block"><style>${nameCss}body{background:#D42A3C;color:#FFF6E9;display:grid;place-content:center;justify-items:center;gap:${w / 14}px}body>svg{width:${w * 0.5}px!important;height:auto!important;overflow:visible}body>span{font-size:${w / 9.6}px}</style>${renderToStaticMarkup(<Chausson hat="coeur" slippers="#FFC857" />)}${renderToStaticMarkup(<Wordmark />)}`, w, h, `${out}/splash/${file}`);
}
await browser.close();
