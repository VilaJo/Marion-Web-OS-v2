/** Les chaussons de l'accueil : le duo qui vit sa vie, et ceux qui traversent la nappe. */
import React, { useEffect, useRef, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server.browser';
import { anyOf } from '../../hooks/usePerso';
import { Apple, Bun, burst, fly, hop, isCalm, speak } from './art';
import { OPENED } from './Opening';

const move = (el: Element, frames: Keyframe[], duration: number, delay = 0) => el.animate(frames, { duration, delay, easing: 'ease-in-out' });
const smile = (els: Element[], ms: number) => els.forEach((el) => { el.classList.add('heureux'); window.setTimeout(() => el.classList.remove('heureux'), ms); });
const middle = (el: Element) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height * 0.3, w: r.width }; };

interface Stage { pair: HTMLElement[]; root: HTMLElement; say: (text: string) => void }
/** Un numéro ; il renvoie sa durée. */
type Act = (s: Stage) => number;

const jump: Act = ({ pair }) => {
    pair.forEach((b, i) => window.setTimeout(() => hop(b), i * 160));
    return 850;
};
const roll: Act = ({ pair }) => {
    pair.forEach((b, i) => {
        const s = i ? -1 : 1, at = '50% 62%';
        move(b, [
            { transformOrigin: at, transform: 'none' },
            { transformOrigin: at, transform: `scale(1.1,.86)`, offset: 0.15 },
            { transformOrigin: at, transform: `translateY(-34%) rotate(${s * 180}deg)`, offset: 0.5 },
            { transformOrigin: at, transform: `rotate(${s * 360}deg) scale(1.1,.86)`, offset: 0.85 },
            { transformOrigin: at, transform: `rotate(${s * 360}deg)` },
        ], 1000, i * 180);
    });
    return 1250;
};
const dance: Act = ({ pair, root }) => {
    smile(pair, 2600);
    pair.forEach((b, i) => {
        const s = i ? -1 : 1;
        const step = (d: number): Keyframe[] => [{ transform: `translate(${d * 5}%,-9%) rotate(${d * 9}deg)` }, { transform: `translate(${d * 6}%,0) rotate(${d * 6}deg) scale(1.05,.94)` }];
        move(b, [{ transform: 'none' }, ...step(s), ...step(-s), ...step(s), ...step(-s), { transform: 'none' }], 2500);
    });
    window.setTimeout(() => burst(root, 'mix', 6), 1200);
    return 2600;
};
const kiss: Act = ({ pair, root }) => {
    smile(pair, 1500);
    pair.forEach((b, i) => {
        const s = i ? -1 : 1, lean = `translateX(${s * 8}%) rotate(${s * 9}deg)`;
        move(b, [{ transform: 'none' }, { transform: lean, offset: 0.25 }, { transform: `${lean} scale(1.03,.96)`, offset: 0.5 }, { transform: lean, offset: 0.75 }, { transform: 'none' }], 1500);
    });
    window.setTimeout(() => burst(root, 'coeurs', 12), 380);
    return 1550;
};
const juggle: Act = ({ pair }) => {
    const [a, b] = pair.map(middle), throws = 4, frames: Keyframe[] = [];
    for (let i = 0; i <= throws; i++) {
        const at = i % 2 ? b.x - a.x : 0;
        frames.push({ transform: `translate(${at}px,0) rotate(${i * 200}deg)`, offset: i / throws, easing: 'cubic-bezier(.2,.6,.5,1)' });
        if (i < throws) frames.push({ transform: `translate(${(b.x - a.x) / 2}px,${-a.w * 0.2}px) rotate(${i * 200 + 100}deg)`, offset: (i + 0.5) / throws, easing: 'cubic-bezier(.5,0,.8,.4)' });
        window.setTimeout(() => move(pair[i % 2], [{ transform: 'none' }, { transform: 'scale(1.07,.9)' }, { transform: 'translateY(-5%) scale(.97,1.05)' }, { transform: 'none' }], 340), i * 620);
    }
    fly(renderToStaticMarkup(<Apple />), a.w * 0.2, a.x, a.y - a.w * 0.1, frames, throws * 620, 0, 'linear');
    return throws * 620 + 350;
};
const swapHats: Act = ({ pair }) => {
    const gap = pair[1].getBoundingClientRect().x - pair[0].getBoundingClientRect().x;
    const units = (gap / pair[0].getBoundingClientRect().width) * 200;
    smile(pair, 3300);
    pair.forEach((b, i) => {
        const there = i ? -units : units, hat = b.querySelector('[data-hat]');
        if (!hat) return;
        const up = `translate(${there / 2}px,-46px) rotate(${i ? -180 : 180}deg)`;
        move(hat, [{ transform: 'none' }, { transform: up, offset: 0.12 }, { transform: `translate(${there}px,0) rotate(0deg)`, offset: 0.24 }, { transform: `translate(${there}px,0) rotate(0deg)`, offset: 0.76 }, { transform: up, offset: 0.88 }, { transform: 'none' }], 3300);
        window.setTimeout(() => hop(b), 1200 + i * 200);
    });
    return 3350;
};
const sneeze: Act = ({ pair: [a, b], say }) => {
    move(a, [{ transform: 'none' }, { transform: 'rotate(-10deg) scale(.95,1.08)', offset: 0.45 }, { transform: 'rotate(13deg) scale(1.12,.86)', offset: 0.55 }, { transform: 'none' }], 1500);
    window.setTimeout(() => {
        say('Atchoum !');
        const from = middle(a);
        for (let i = 0; i < 12; i++) {
            fly('<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="10" fill="#fff"/></svg>', 12 + Math.random() * 26, from.x + from.w * 0.25, from.y + from.w * 0.2, [
                { transform: 'scale(.2)', opacity: 0.95 },
                { transform: `translate(${60 + Math.random() * 190}px,${(Math.random() - 0.65) * 130}px) scale(1.4)`, opacity: 0 },
            ], 1000 + Math.random() * 500);
        }
        move(b, [{ transform: 'none' }, { transform: 'translate(9%,-12%) rotate(13deg)' }, { transform: 'translateX(5%) rotate(4deg)' }, { transform: 'none' }], 900);
    }, 760);
    return 1900;
};
const ACTS = [jump, kiss, roll, swapHats, dance, juggle, sneeze];

/** Entrée en scène, chacun de son côté, à petits bonds. */
const arrive: Act = ({ pair }) => {
    pair.forEach((b, i) => {
        const s = i ? 1 : -1, hops = 4, frames: Keyframe[] = [];
        for (let h = 0; h <= hops; h++) {
            const x = s * 170 * (1 - h / hops);
            frames.push({ transform: `translateX(${x}%) scale(1.07,.9)`, offset: h / hops });
            if (h < hops) frames.push({ transform: `translate(${x - (s * 170) / hops / 2}%,-20%) rotate(${s * -7}deg) scale(.96,1.05)`, offset: (h + 0.5) / hops });
        }
        frames[frames.length - 1] = { transform: 'none', offset: 1 };
        b.animate(frames, { duration: 1300, delay: i * 120, easing: 'linear', fill: 'backwards' });
    });
    return 1450;
};

export const Duo: React.FC<{ asleep: boolean; words: string[]; sleepWords: string[] }> = ({ asleep, words, sleepWords }) => {
    const root = useRef<HTMLDivElement>(null);
    const [bubble, setBubble] = useState('');
    const [awake, setAwake] = useState(false);
    const timer = useRef(0);
    const busyUntil = useRef(0);
    const turn = useRef(0);

    const say = (text: string) => {
        setBubble(text);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setBubble(''), 2300);
    };
    const run = (act: Act) => {
        if (isCalm() || !root.current || performance.now() < busyUntil.current) return;
        const pair = [...root.current.querySelectorAll<HTMLElement>('button')];
        busyUntil.current = performance.now() + act({ pair, root: root.current, say });
    };
    const live = useRef({ run, asleep });
    live.current = { run, asleep };

    useEffect(() => {
        const look = (e: PointerEvent) => root.current?.querySelectorAll('svg').forEach((svg) => {
            const r = svg.getBoundingClientRect(), x = e.clientX - r.x - r.width / 2, y = e.clientY - r.y - r.height / 2, d = Math.hypot(x, y) || 1;
            const eyes = svg.querySelector<SVGGElement>('[data-eyes]');
            if (eyes) eyes.style.transform = `translate(${(x / d) * 4}px,${(y / d) * 4}px)`;
        });
        const enter = () => { busyUntil.current = 0; live.current.run(arrive); };
        // Sans qu'on les touche, ils font un petit numéro de temps en temps.
        let idle = 0;
        const next = () => {
            idle = window.setTimeout(() => {
                const r = root.current?.getBoundingClientRect();
                if (r && r.bottom > 80 && !document.hidden && !live.current.asleep) live.current.run(ACTS[1 + Math.floor(Math.random() * (ACTS.length - 1))]);
                next();
            }, 7000 + Math.random() * 5000);
        };
        if (!document.querySelector('[data-ouverture]')) enter();
        next();
        window.addEventListener('pointermove', look);
        window.addEventListener(OPENED, enter);
        return () => {
            window.removeEventListener('pointermove', look);
            window.removeEventListener(OPENED, enter);
            window.clearTimeout(idle);
            window.clearTimeout(timer.current);
        };
    }, []);

    useEffect(() => {
        if (!awake) return;
        const t = window.setTimeout(() => setAwake(false), 4500);
        return () => window.clearTimeout(t);
    }, [awake]);

    const poke = () => {
        const list = asleep ? sleepWords : words, n = turn.current++;
        say(list[n % list.length]);
        if (asleep) setAwake(true);
        run(asleep ? jump : ACTS[n % ACTS.length]);
    };

    const sleeping = asleep && !awake;
    return (
        <div ref={root} className="relative flex justify-center w-full max-w-[560px] mx-auto pt-14">
            <span
                role="status"
                className={`absolute top-1 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap rounded-full bg-white px-4 py-2 font-extrabold text-[#4A1520] transition-[opacity,scale] duration-200 ${bubble ? 'opacity-100 scale-100' : 'opacity-0 scale-75'}`}
            >
                {bubble}
            </span>
            {(['toque', 'pomme'] as const).map((hat, i) => (
                <button key={hat} type="button" aria-label={i ? 'Deuxième chausson' : 'Premier chausson'} className="w-[53%] -mx-[3%] origin-bottom" onClick={poke}>
                    <Bun hat={hat} slippers={i ? 'var(--slip2)' : 'var(--slip)'} asleep={sleeping} className="w-full block chausson-breathe" />
                </button>
            ))}
        </div>
    );
};

/* ------------------------------------------------------------------ */
/* Ceux qui traversent la nappe                                        */
/* ------------------------------------------------------------------ */

const PARADES = ['seul', 'pomme', 'famille'] as const;

export const Parade: React.FC<{ asleep: boolean; words: string[] }> = ({ asleep, words }) => {
    const ref = useRef<HTMLButtonElement>(null);
    const [kind, setKind] = useState<(typeof PARADES)[number]>('seul');
    const [walking, setWalking] = useState(false);
    const [back, setBack] = useState(false);
    const count = useRef(0);

    useEffect(() => {
        if (walking) return;
        const t = window.setTimeout(() => {
            if (isCalm() || document.hidden) { count.current += 1; setKind(PARADES[count.current % 3]); return; }
            setKind(PARADES[count.current++ % 3]);
            setBack(Math.random() < 0.5);
            setWalking(true);
        }, count.current ? 14_000 + Math.random() * 12_000 : 4500);
        return () => window.clearTimeout(t);
    }, [walking, kind]);

    useEffect(() => {
        const el = ref.current;
        if (!walking || !el) return;
        const width = window.innerWidth, path = [`translateX(${-el.offsetWidth - 20}px)`, `translateX(${width + 20}px)`];
        const walk = el.animate((back ? path.reverse() : path).map((transform) => ({ transform })), { duration: width * (asleep ? 20 : 12), easing: 'linear' });
        walk.onfinish = () => setWalking(false);
        return () => walk.cancel();
    }, [walking]);

    if (!walking) return null;
    return (
        <button
            ref={ref} type="button" tabIndex={-1} aria-hidden="true" className="chausson-parade"
            onClick={(e) => { hop(e.currentTarget.firstElementChild); burst(e.currentTarget, 'mix', 10); speak(e.currentTarget, anyOf(words)); }}
        >
            <span className="flex items-end gap-1" style={back ? { transform: 'scaleX(-1)' } : undefined}>
                {kind === 'famille' && [30, 38].map((w, i) => <Bun key={w} slippers={i ? 'var(--slip)' : '#fff'} asleep={asleep} className="chausson-marche shrink-0" style={{ width: w }} />)}
                <Bun hat={kind === 'pomme' ? 'toque' : 'pomme'} slippers="var(--slip2)" shy={asleep} className="chausson-marche shrink-0" style={{ width: 66 }} />
                {kind === 'pomme' && <span className="chausson-roule block w-6 shrink-0"><Apple /></span>}
            </span>
        </button>
    );
};
