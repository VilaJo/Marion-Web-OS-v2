import React from 'react';
import { Bun } from './chausson/art';
import { Wordmark } from './chausson/Logo';

export interface SplashScreenProps {
    visible: boolean;
    loadingText: string;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ visible, loadingText }) => (
    <div
        role="status"
        className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center gap-6 chausson-splash transition-opacity duration-500 ${visible ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
    >
        <div className="flex w-72">
            <Bun hat="toque" slippers="var(--slip)" className="w-1/2 chausson-bounce" />
            <Bun hat="pomme" slippers="var(--slip2)" className="w-1/2 chausson-bounce" style={{ animationDelay: '-.5s' }} />
        </div>
        <Wordmark className="text-5xl" />
        <p className="text-xl font-bold px-6 text-center">{loadingText}</p>
    </div>
);
