/** Le logo : un chausson coiffé d'une pomme-cœur, et un nom dont les deux « o » sont les deux chaussons. */
import React from 'react';
import { Bun } from './art';
import { APP_NAME } from '../../utils/brand';

export const Mark: React.FC<{ className?: string }> = ({ className }) => <Bun hat="coeur" className={className} />;

export const Wordmark: React.FC<{ className?: string }> = ({ className = '' }) => (
    <span role="img" aria-label={APP_NAME} className={`chausson-nom ${className}`}>
        {[...APP_NAME].map((letter, i) => (
            <span key={i} aria-hidden="true" data-lettre={letter}>
                {letter === 'o' ? <Bun ring /> : letter}
            </span>
        ))}
    </span>
);
