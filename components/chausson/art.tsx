/** Les chaussons aux pommes : dessins et petites animations de l'app. */
import React, { useId, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server.browser';

const CRIMPS = Array.from({ length: 15 }, (_, i) => {
    const a = Math.PI * (1 + i / 14);
    return [100 + 83 * Math.cos(a), 110 + 82 * Math.sin(a)];
});
const BODY = 'M18 112C18 52 54 24 100 24s82 28 82 88c0 16-16 20-82 20s-82-4-82-20z';

const Slipper = ({ x, color }: { x: number; color: string }) => (
    <>
        <path fill={color} d={`M${x - 23} 166c-4-20 10-26 22-24 14 2 26 10 24 24z`} />
        <path fill="#fff" d={`M${x - 25} 163h50q3 8-4 8h-42q-7 0-4-8z`} />
        <circle cx={x - 3} cy={147} r={8} fill="#fff" />
    </>
);

interface BunProps {
    /** Pâte crue tant que la tâche n'est pas faite. */
    raw?: boolean;
    slippers?: string;
    hat?: 'toque' | 'pomme' | 'coeur';
    asleep?: boolean;
    /** Yeux fermés, sans dormir. */
    shy?: boolean;
    /** Contour de la couleur du texte : le chausson se lit comme une lettre. */
    ring?: boolean;
    className?: string;
    style?: React.CSSProperties;
}

export const Bun: React.FC<BunProps> = ({ raw, slippers, hat, asleep, shy, ring, className = '', style }) => {
    const clip = useId();
    const [blink] = useState(() => -Math.random() * 6);
    const [dough, edge, shine] = raw ? ['#F8E3BD', '#E8C893', '#FFF5DF'] : ['#F0A63E', '#CC7722', '#FFD489'];
    return (
        <svg
            viewBox={`0 ${hat ? -14 : 14} 200 ${(slippers ? 162 : 128) + (hat ? 28 : 0)}`}
            className={`overflow-visible ${className}`}
            style={style}
            aria-hidden="true"
        >
            <clipPath id={clip}><path d={BODY} /></clipPath>
            {slippers && (
                <g data-feet="">
                    {[72, 130].map((x, i) => (
                        <g key={x} data-pied={i}>
                            <path stroke="#A85A18" strokeWidth={9} strokeLinecap="round" d={`M${i ? 126 : 74} 128v20`} />
                            <Slipper x={x} color={slippers} />
                        </g>
                    ))}
                </g>
            )}
            {ring && <g fill="currentColor">{CRIMPS.map(([cx, cy]) => <circle key={cx} cx={cx} cy={cy} r={23} />)}<path stroke="currentColor" strokeWidth={24} strokeLinejoin="round" d={BODY} /></g>}
            <g data-pate="" fill={edge}>{CRIMPS.map(([cx, cy]) => <circle key={cx} cx={cx} cy={cy} r={12} />)}</g>
            <path data-pate="" fill={dough} d={BODY} />
            <g clipPath={`url(#${clip})`}>
                <path fill={edge} opacity={0.45} d="M10 118q90 26 184-22v50H10z" />
                <path fill="none" stroke={shine} strokeWidth={9} strokeLinecap="round" d="M36 84q10-34 40-46" />
                <g fill="none" stroke={edge} strokeWidth={6} strokeLinecap="round">
                    <path d="M100 34v24M114 38q22 6 30 22M126 62q18 4 28 16M86 46q-16 6-22 18" />
                </g>
            </g>
            {asleep || shy ? (
                <path fill="none" stroke="#4A1520" strokeWidth={5} strokeLinecap="round" d="M70 88q8 7 16 0M114 88q8 7 16 0" />
            ) : (
                <>
                    <g data-eyes=""><g className="chausson-cligne" fill="#4A1520" style={{ animationDelay: `${blink}s` }}><circle cx={78} cy={88} r={7} /><circle cx={122} cy={88} r={7} /></g></g>
                    <path data-happy="" opacity={0} fill="none" stroke="#4A1520" strokeWidth={5.5} strokeLinecap="round" d="M69 91q9-12 18 0M113 91q9-12 18 0" />
                </>
            )}
            <path fill="none" stroke="#4A1520" strokeWidth={5} strokeLinecap="round" d="M90 101q10 10 20 0" />
            <g fill="#F0605A" opacity={0.55}><ellipse cx={60} cy={103} rx={11} ry={7} /><ellipse cx={140} cy={103} rx={11} ry={7} /></g>
            {hat === 'coeur' && (
                <g data-hat="">
                    <path fill="#FF7F92" stroke="#FFF6E9" strokeWidth={5} strokeLinejoin="round" d="M100 37C62 13 75-15 100-4c25-11 38 17 0 41z" />
                    <path fill="none" stroke="#6B3A17" strokeWidth={5} strokeLinecap="round" d="M100-4q0-8 4-13" />
                    <path fill="#5C9A4A" d="M104-12q11-15 26-6-10 14-26 6z" />
                </g>
            )}
            {hat === 'pomme' && (
                <g data-hat="">
                    <path fill="#D42A3C" stroke="#FFF6E9" strokeWidth={5} d="M137 8c-16-10-28 4-22 20 4 11 14 14 22 10 8 4 18 1 22-10 6-16-6-30-22-20z" />
                    <path fill="none" stroke="#6B3A17" strokeWidth={5} strokeLinecap="round" d="M137 10q0-10 6-16" />
                    <path fill="#5C9A4A" d="M143 0q12-14 24-4-10 12-24 4z" />
                </g>
            )}
            {hat === 'toque' && (
                <g data-hat="">
                    <path fill="#fff" d="M70 34l-6-22C48 6 54-14 72-9 80-24 108-20 110-6c18 0 18 20 4 24l0 14z" />
                    <path stroke="#E6D6CC" strokeWidth={4} strokeLinecap="round" d="M69 24l43-1" />
                </g>
            )}
            {asleep && [0, 1, 2].map((i) => <text key={i} className="chausson-zz" style={{ animationDelay: `${i * -1.2}s` }} x={158} y={34} fontSize={20 + i * 5} fontWeight={800} fill="#FFC857">z</text>)}
        </svg>
    );
};

export const Apple = () => (
    <svg viewBox="0 0 48 52" className="w-full overflow-visible">
        <path fill="#D42A3C" stroke="#fff" strokeWidth={2} d="M24 14C8 4-2 20 4 36c4 12 14 16 20 11 6 5 16 1 20-11 6-16-4-32-20-22z" />
        <path stroke="#6B3A17" strokeWidth={4} strokeLinecap="round" d="M24 13q0-7 4-11" />
        <path fill="#5C9A4A" d="M27 7q8-9 16-2-7 8-16 2z" />
    </svg>
);

export const HeartShape = ({ color = '#FF6F85' }: { color?: string }) => (
    <svg viewBox="0 0 24 24" className="w-full overflow-visible"><path fill={color} stroke="#fff" strokeWidth={1.6} strokeLinejoin="round" d="M12 21C-6 9 5-2 12 6c7-8 18 3 0 15z" /></svg>
);

export const Toque = ({ className }: { className?: string }) => (
    <svg viewBox="0 0 100 66" className={className} aria-hidden="true">
        <path fill="#fff" d="M20 62V40C2 36 4 12 24 14 30-2 70-2 76 14c20-2 22 22 4 26v22z" />
        <path stroke="#E6D6CC" strokeWidth={3} strokeLinecap="round" d="M20 52h60M40 44V30M60 44V30" />
    </svg>
);

/* ------------------------------------------------------------------ */
/* Animations                                                          */
/* ------------------------------------------------------------------ */

const CALM_KEY = 'eonora_mode_calme';
export const isCalm = () =>
    localStorage.getItem(CALM_KEY) === '1' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const setCalm = (calm: boolean) => {
    localStorage.setItem(CALM_KEY, calm ? '1' : '0');
    document.documentElement.classList.toggle('calme', calm);
};

export function fly(shape: string, size: number, x: number, y: number, frames: Keyframe[], duration: number, delay = 0, easing = 'cubic-bezier(.25,.6,.5,1)') {
    const el = document.createElement('div');
    el.className = 'chausson-bit';
    el.style.cssText = `width:${size}px;left:${x - size / 2}px;top:${y - size / 2}px`;
    el.innerHTML = shape;
    document.body.append(el);
    el.animate(frames, { duration, delay, easing, fill: 'both' }).onfinish = () => el.remove();
}

/** Petits éclats autour d'un élément : pommes qui tombent, ou cœurs qui montent. */
export function burst(from: Element, kind: 'pommes' | 'coeurs' | 'mix', count = 10) {
    if (isCalm()) return;
    const box = from.getBoundingClientRect();
    const apple = renderToStaticMarkup(<Apple />);
    const heart = renderToStaticMarkup(<HeartShape />);
    for (let i = 0; i < count; i++) {
        const drift = (Math.random() - 0.5) * 230;
        const up = 60 + Math.random() * 90;
        const isApple = kind === 'pommes' || (kind === 'mix' && i % 2 === 0);
        fly(isApple ? apple : heart, 28, box.x + box.width / 2, box.y + box.height / 2, [
            { transform: 'scale(.2)', opacity: 1 },
            { transform: `translate(${drift * 0.6}px,${-up}px) rotate(${drift}deg)`, opacity: 1, offset: 0.45 },
            { transform: `translate(${drift}px,${isApple ? 170 : -up - 70}px) rotate(${drift * 2}deg)`, opacity: 0 },
        ], 1300);
    }
}

/** Pluie de chaussons, de pommes et de cœurs. */
export function rain() {
    if (isCalm()) return;
    const shapes = [<Apple />, <Bun className="w-full" />, <HeartShape color="#FF9FAE" />].map((s) => renderToStaticMarkup(s));
    for (let i = 0; i < 34; i++) {
        const kind = i % 3;
        fly(shapes[kind], [38, 74, 30][kind], Math.random() * window.innerWidth, -60, [
            { transform: 'none' },
            { transform: `translateY(${window.innerHeight + 140}px) rotate(${Math.random() * 500 - 250}deg)` },
        ], 1500, Math.random() * 500);
    }
}

/** Une bulle au-dessus d'un élément, le temps de la lire. */
export function speak(from: Element, text: string) {
    const box = from.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = 'chausson-say';
    el.setAttribute('role', 'status');
    el.textContent = text;
    document.body.append(el);
    const half = el.offsetWidth / 2 + 12;
    el.style.left = `${Math.min(Math.max(box.x + box.width / 2, half), window.innerWidth - half)}px`;
    el.style.top = `${Math.max(box.y - 14, 90)}px`;
    window.setTimeout(() => el.remove(), 2600);
}

export function hop(el: Element | null | undefined) {
    if (!el || isCalm()) return;
    el.animate([
        { transform: 'none' },
        { transform: 'scale(1.12,.84)' },
        { transform: 'translateY(-26px) scale(.94,1.08) rotate(5deg)' },
        { transform: 'scale(1.08,.9)' },
        { transform: 'none' },
    ], { duration: 650, easing: 'ease-out' });
}

/** La vapeur qui sort du four. */
export function steam(from: Element, color = '#E9A98F', count = 4) {
    if (isCalm()) return;
    const box = from.getBoundingClientRect(), size = box.width * 0.2;
    const wisp = `<svg viewBox="0 0 24 50" style="overflow:visible"><path fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" d="M12 48q-12-12 0-24t0-24"/></svg>`;
    for (let i = 0; i < count; i++) {
        fly(wisp, size, box.x + box.width * (0.2 + (0.6 * i) / Math.max(1, count - 1)), box.y + box.height * 0.1, [
            { transform: 'translateY(20px) scaleY(.4)', opacity: 0 },
            { transform: 'translateY(-14px)', opacity: 0.85, offset: 0.35 },
            { transform: `translate(${i % 2 ? 10 : -10}px,${-box.height * 0.55}px) scaleY(1.3)`, opacity: 0 },
        ], 1150, i * 90);
    }
}

/** Au four : la pâte s'écrase, gonfle, fume, puis bondit de joie. */
export function bakeBun(bun: Element) {
    if (isCalm()) return;
    bun.classList.add('heureux');
    window.setTimeout(() => bun.classList.remove('heureux'), 2200);
    bun.animate([
        { transform: 'none', filter: 'none' },
        { transform: 'scale(1.14,.78)', filter: 'none', offset: 0.14 },
        { transform: 'scale(1.2,1.22)', filter: 'brightness(1.12) drop-shadow(0 0 16px #FFB52E)', offset: 0.5 },
        { transform: 'scale(1.1,.86)', filter: 'none', offset: 0.64 },
        { transform: 'translateY(-34px) rotate(-10deg) scale(.96,1.06)', filter: 'none', offset: 0.78 },
        { transform: 'scale(1.08,.9)', filter: 'none', offset: 0.91 },
        { transform: 'none', filter: 'none' },
    ], { duration: 1350, easing: 'ease-in-out' });
    window.setTimeout(() => steam(bun), 420);
}

/** Le bateau qui avance vers le yacht. */
export const Boat: React.FC<{ name: string }> = ({ name }) => (
    <svg viewBox="0 0 120 104" aria-hidden="true" className="w-full block">
        <path fill="#fff" d="M62 4v50H26z" />
        <path fill="var(--brand-color)" d="M68 14v40h30z" />
        <path stroke="var(--hull)" strokeWidth={4} d="M65 2v62" />
        <path fill="var(--hull)" d="M6 62h108L98 96H24z" />
        <text x={60} y={84} textAnchor="middle" fontSize={17} fontWeight={800} fill="#fff">{name}</text>
    </svg>
);
