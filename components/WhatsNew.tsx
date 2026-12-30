import React, { useState, useEffect } from 'react';
import { Modal } from './Shared';
import { Bun } from './chausson/art';

const CURRENT_VERSION = "2.18.0";

const NEWS = [
    ["Ton agenda dès l'ouverture.", "Toute ta semaine en haut de l'accueil, avec tes couleurs. Fais glisser un rendez-vous pour changer son jour."],
    ['Un cerveau au choix.', 'Franck réfléchit avec Claude, ChatGPT ou Gemini. On en change dans Paramètres, puis IA.'],
    ["L'app s'appelle La chochonade.", 'Nouveau logo, nouvelle ouverture, et des chaussons bien plus remuants. Clique dessus !'],
    ['Le garde-manger.', 'Chaque matin, une gazette de nouvelles choisies pour toi, avec photos. Garde ce qui te plaît.'],
    ['La recette.', "Choisis jusqu'à trois trouvailles : Franck propose couleurs, polices et sections pour ton client."],
    ['Franck prépare la nuit.', 'Relances, factures du mois, réponses : tu goûtes, tu corriges, tu valides. Rien ne part sans toi.'],
    ['La corbeille.', 'Un dossier ou une facture supprimés se retrouvent dans « Plus », puis Corbeille.'],
];

export const WhatsNew: React.FC = () => {
    const [isOpen, setIsOpen] = useState(false);

    useEffect(() => {
        const lastSeenVersion = localStorage.getItem('marion_crm_version');
        if (lastSeenVersion !== CURRENT_VERSION) {
            setTimeout(() => setIsOpen(true), 1500);
        }
    }, []);

    const handleClose = () => {
        localStorage.setItem('marion_crm_version', CURRENT_VERSION);
        setIsOpen(false);
    };

    return (
        <Modal isOpen={isOpen} onClose={handleClose} title="" width="max-w-2xl">
            <div className="px-4 pb-6 text-center">
                <div className="chausson-hug rounded-3xl"><Bun hat="toque" slippers="var(--slip)" className="w-36" /></div>
                <h2 className="text-4xl mt-4 mb-6">Tout beau, tout chaud</h2>
                <ul className="text-left space-y-4 text-lg max-w-lg mx-auto">
                    {NEWS.map(([title, text]) => (
                        <li key={title}><strong>{title}</strong> {text}</li>
                    ))}
                </ul>
                <button type="button" onClick={handleClose} className="chausson-btn mt-8">C'est parti</button>
                <p className="text-sm mt-4 text-slate-500 dark:text-slate-300">Version {CURRENT_VERSION}</p>
            </div>
        </Modal>
    );
};
