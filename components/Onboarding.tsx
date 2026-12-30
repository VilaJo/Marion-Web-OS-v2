import React, { useState } from 'react';
import { Bun } from './chausson/art';
import { BrainPicker } from './chausson/BrainPicker';

/** Première connexion : Marion donne un cerveau à Franck, ou remet ça à plus tard. */
const Onboarding: React.FC<{ onSetupComplete: () => void; onLater: () => void }> = ({ onSetupComplete, onLater }) => {
    const [name, setName] = useState('');
    return (
        <div className="brain-page">
            <main>
                <Bun hat="coeur" slippers="var(--slip)" style={{ width: 128 }} />
                <h1>{name ? 'Franck est réveillé !' : 'Donne un cerveau à Franck'}</h1>
                {name ? <p>Il réfléchit avec {name}. On ouvre la maison…</p> : (
                    <>
                        <p>Choisis avec quelle intelligence il travaille, puis colle ta clé. Tu pourras changer dans Paramètres.</p>
                        <BrainPicker onDone={(n) => { setName(n); setTimeout(onSetupComplete, 1600); }} />
                        <button type="button" className="brain-later" onClick={onLater}>Plus tard, je visite d'abord</button>
                    </>
                )}
            </main>
        </div>
    );
};

export default Onboarding;
