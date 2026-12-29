/**
 * L'ouverture : deux chaussons crus tombent sur la nappe, on les garnit, ils dorent,
 * enfilent leurs pantoufles, se font un câlin, puis deviennent les deux « o » du nom.
 * Une fois par session. Un clic ou une touche la passe ; le mode calme la supprime.
 */
import React, { useEffect, useRef, useState } from 'react';
import { useAuthStore } from '../../stores';
import { Apple, Bun, burst, isCalm, steam } from './art';
import { Wordmark } from './Logo';

const SEEN = 'chochonade_ouverte';
const REPLAY = 'chochonade:revoir';
/** Émis quand le rideau se lève : le duo de l'accueil entre en scène. */
export const OPENED = 'chochonade:ouverte';
export const replayOpening = () => window.dispatchEvent(new Event(REPLAY));

export const Opening: React.FC = () => {
    const ready = useAuthStore((s) => s.isAuthenticated && (s.isConfigured === true || (s.isConfigured === false && s.brainLater)));
    const [on, setOn] = useState(false);
    useEffect(() => {
        if (!ready || sessionStorage.getItem(SEEN)) return;
        sessionStorage.setItem(SEEN, '1');
        if (!isCalm()) setOn(true);
    }, [ready]);
    useEffect(() => {
        const again = () => setOn(true);
        window.addEventListener(REPLAY, again);
        return () => window.removeEventListener(REPLAY, again);
    }, []);
    return on ? <Show onEnd={() => setOn(false)} /> : null;
};

const appIsReady = () => !!document.querySelector('.chausson-header') && !document.querySelector('.chausson-splash.opacity-100');
const REST = 'translateY(20.5%)'; // sans pantoufles, la pâte touche la nappe

const Show: React.FC<{ onEnd: () => void }> = ({ onEnd }) => {
    const root = useRef<HTMLDivElement>(null);
    const [raw, setRaw] = useState(true);
    const end = useRef(onEnd);
    end.current = onEnd;

    useEffect(() => {
        const el = root.current!;
        const all = (s: string) => [...el.querySelectorAll<HTMLElement>(s)];
        const buns = all('.ouv-bun'), apples = all('.ouv-pomme'), letters = all('[data-lettre]');
        const slots = letters.filter((l) => l.dataset.lettre === 'o');
        const [table] = all('.ouv-table'), [oven] = all('.ouv-four');
        let over = false;
        let wake = () => {};
        const wait = (ms: number) => new Promise<void>((ok) => { const t = window.setTimeout(ok, ms); wake = () => { window.clearTimeout(t); ok(); }; });
        const go = (target: Element, frames: Keyframe[], duration: number, delay = 0, easing = 'ease-in-out') =>
            target.animate(frames, { duration, delay, easing, fill: 'both' });

        const story: (() => number)[] = [
            // 1. Deux pâtes crues tombent sur la nappe.
            () => {
                buns.forEach((b, i) => go(b, [
                    { transform: `translateY(-90vh) rotate(${i ? 40 : -40}deg)`, easing: 'cubic-bezier(.5,0,.9,.6)' },
                    { transform: `${REST} scale(1.25,.68)`, offset: 0.55, easing: 'ease-out' },
                    { transform: 'translateY(-4%) scale(.94,1.08)', offset: 0.75, easing: 'ease-in' },
                    { transform: `${REST} scale(1.08,.9)`, offset: 0.9 },
                    { transform: REST },
                ], 850, i * 140));
                return 960;
            },
            // 2. On garnit : une pomme dans chacun.
            () => {
                apples.forEach((a, i) => go(a, [
                    { transform: 'translateY(-75vh) rotate(-200deg)', opacity: 1 },
                    { transform: 'none', opacity: 1, offset: 0.85 },
                    { transform: 'translateY(30%) scale(.1)', opacity: 0 },
                ], 460, i * 120, 'cubic-bezier(.5,0,.8,.7)'));
                buns.forEach((b, i) => go(b, [{ transform: REST }, { transform: `${REST} scale(1.16,.8)` }, { transform: `${REST} scale(.95,1.07)` }, { transform: REST }], 380, 380 + i * 120));
                return 760;
            },
            // 3. Au four : ça gonfle et ça dore.
            () => {
                setRaw(false);
                go(oven, [{ opacity: 0, transform: 'scale(.5)' }, { opacity: 0.95, transform: 'scale(1.1)', offset: 0.5 }, { opacity: 0, transform: 'scale(1.3)' }], 1150);
                buns.forEach((b) => {
                    go(b, [{ transform: REST }, { transform: `${REST} scale(1.2,1.16)`, offset: 0.6 }, { transform: `${REST} scale(.95,1.03)`, offset: 0.85 }, { transform: REST }], 1050);
                    window.setTimeout(() => { if (!over) steam(b, '#fff', 5); }, 420);
                });
                return 1060;
            },
            // 4. Pantoufles et chapeaux.
            () => {
                buns.forEach((b, i) => {
                    go(b.querySelector('[data-feet]')!, [{ transform: 'translateY(-40px) scale(.2)', opacity: 0 }, { transform: 'scale(1.25)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], 340, i * 90);
                    go(b, [{ transform: REST }, { transform: 'translateY(-16%) scale(.95,1.07)', offset: 0.6 }, { transform: 'none' }], 420, i * 90);
                    go(b.querySelector('[data-hat]')!, [{ transform: 'translateY(-420px) rotate(-60deg)', opacity: 1 }, { transform: 'translateY(8px) scaleY(.75)', opacity: 1, offset: 0.75 }, { transform: 'none', opacity: 1 }], 460, 240 + i * 110, 'ease-in');
                });
                return 860;
            },
            // 5. Le câlin.
            () => {
                buns.forEach((b, i) => {
                    const s = i ? -1 : 1;
                    b.classList.add('heureux');
                    go(b, [
                        { transform: 'none' },
                        { transform: `translate(${s * 14}%,-24%) rotate(${s * -6}deg)`, offset: 0.24 },
                        { transform: `translateX(${s * 30}%) rotate(${s * 12}deg) scale(.94,1.04)`, offset: 0.46 },
                        { transform: `translateX(${s * 27}%) rotate(${s * 7}deg)`, offset: 0.72 },
                        { transform: `translateX(${s * 30}%) rotate(${s * 11}deg)` },
                    ], 1000);
                });
                window.setTimeout(() => { if (!over) burst(oven, 'coeurs', 16); }, 430);
                return 1040;
            },
            // 6. Ils deviennent les deux « o ».
            () => {
                go(table, [{ transform: 'none' }, { transform: 'translateY(110%)' }], 600, 0, 'ease-in');
                letters.forEach((l, i) => l.dataset.lettre !== 'o' && go(l, [
                    { transform: 'translateY(.9em) scale(.2) rotate(-20deg)', opacity: 0 },
                    { transform: 'translateY(-.18em) scale(1.12)', opacity: 1, offset: 0.7 },
                    { transform: 'none', opacity: 1 },
                ], 460, 160 + i * 42));
                buns.forEach((b, i) => {
                    const from = b.parentElement!.getBoundingClientRect(), to = slots[i].firstElementChild!.getBoundingClientRect(), s = i ? -1 : 1;
                    const x = to.x - from.x, y = to.y - from.y - 0.14 * to.width, k = to.width / from.width;
                    b.querySelectorAll('[data-feet],[data-hat]').forEach((part) => go(part, [{ opacity: 1 }, { opacity: 0 }], 240, 180));
                    go(b, [
                        { transformOrigin: '0 0', transform: `translate(${s * 0.3 * from.width}px,0px) rotate(0deg) scale(1)` },
                        { transformOrigin: '0 0', transform: `translate(${(s * 0.3 * from.width + x) / 2}px,${Math.min(y, 0) - from.height * 0.35}px) rotate(${s * 200}deg) scale(${(1 + k) / 2})`, offset: 0.5 },
                        { transformOrigin: '0 0', transform: `translate(${x}px,${y}px) rotate(${s * 360}deg) scale(${k})` },
                    ], 880, i * 110);
                });
                return 1010;
            },
            // 7. Le nom est complet : une vague.
            () => {
                buns.forEach((b) => { b.style.visibility = 'hidden'; });
                slots.forEach((s) => { s.style.visibility = 'visible'; });
                letters.forEach((l, i) => go(l, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-.22em) rotate(-4deg)', opacity: 1 }, { transform: 'none', opacity: 1 }], 420, i * 38));
                burst(slots[0], 'mix', 8);
                burst(slots[1], 'mix', 8);
                return 1150;
            },
        ];

        const skip = () => { over = true; wake(); };
        window.addEventListener('keydown', skip);
        el.addEventListener('click', skip);
        let gone = false;

        void (async () => {
            await Promise.race([document.fonts.load('60px Caprasimo').catch(() => []), wait(700)]);
            for (const scene of story) { if (over || gone) break; await wait(scene()); }
            // Les données ne sont pas encore là : on garde le nom à l'écran, dix secondes au plus.
            for (let i = 0; i < 100 && !appIsReady() && !gone; i++) await new Promise((ok) => window.setTimeout(ok, 100));
            if (gone) return;
            window.dispatchEvent(new Event(OPENED));
            go(el, [{ transform: 'none' }, { transform: 'translateY(calc(-100% - 60px))' }], over ? 380 : 720, 0, 'cubic-bezier(.6,0,.3,1)').onfinish = () => end.current();
        })();
        return () => { gone = true; over = true; wake(); window.removeEventListener('keydown', skip); };
    }, []);

    return (
        <div ref={root} className="ouv" data-ouverture="">
            <div className="ouv-four" />
            <div className="ouv-table" />
            <div className="ouv-nom"><Wordmark /></div>
            {(['toque', 'pomme'] as const).map((hat, i) => (
                <div key={hat} className="ouv-place" style={{ ['--cote' as string]: i ? 0.12 : -1.12 }}>
                    <div className="ouv-bun"><Bun raw={raw} hat={hat} slippers={i ? 'var(--slip2)' : 'var(--slip)'} className="block w-full" /></div>
                    <div className="ouv-pomme"><Apple /></div>
                </div>
            ))}
            <button type="button" className="ouv-passer">Passer</button>
            <div className="vichy absolute inset-x-0 top-full" />
        </div>
    );
};
