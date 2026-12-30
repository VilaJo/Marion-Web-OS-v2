# Journal des Modifications (Changelog)

Toutes les modifications notables de **Marion CRM / Eonora Tech OS** seront documentées dans ce fichier.

## [2.18.0] - 2026-12-30

### Ajouté
- Accueil : le calendrier s'ouvre en premier, par jour, semaine ou mois, avec les couleurs de Marion, ses tâches et ses factures. On ajoute, modifie, déplace et supprime sur place
- Accueil : heure et météo ; le reste du tableau de bord suit juste en dessous

### Corrigé
- Les rendez-vous Google et Infomaniak apparaissent sur l'accueil, et il n'en manque plus au-delà de 100
- Modifier un rendez-vous n'efface plus son lieu, ses invités ni son lien Meet dans Google
- Un rendez-vous créé dans l'app puis changé dans Google montre la nouvelle heure ; changé dans l'agenda complet, il part aussi vers Google
- Le message « Mise à jour disponible » ne s'affiche que pour une version vraiment plus récente
- Installation : une ancienne version ne peut plus remplacer une plus récente, l'app ouverte se ferme avant la mise à jour et le disque d'installation est éjecté
- Facture : la police d'origine est de retour (Raleway, titres en Montserrat), à l'écran et dans le PDF
- Facture : le PDF est de nouveau blanc et identique à la feuille à l'écran, avec la partie QR en bas de page

## [2.17.0] - 2026-12-28

### Ajouté
- Première connexion : choisir le cerveau de Franck (Claude, ChatGPT ou Gemini) et coller sa clé, vérifiée avant d'être enregistrée. Possible aussi plus tard
- Chat, actions, coach, Gazette, recettes et préparation de la nuit utilisent le cerveau choisi. On en change dans Paramètres → IA ou dans le menu de Franck

### Corrigé
- Quand le serveur est éteint, l'app ne redemande plus la clé

### Inchangé
- Une clé Gemini déjà enregistrée continue de servir, sans rien refaire
- Avec Claude ou ChatGPT, la création d'images demande une clé Gemini en plus ; avec Claude, les messages vocaux aussi

## [2.16.0] - 2026-12-28

### Ajouté
- L'app s'appelle « La chochonade » : nouveau logo, nouvelles icônes, nouveau nom sur le Mac
- Ouverture animée, une fois par session, que l'on peut passer ou revoir (menu « Plus »)
- Accueil : le duo fait des numéros tout seul, des chaussons traversent la nappe, les tâches cuisent vraiment, un capitaine sur le bateau

### Inchangé
- Le portail, les factures et les e-mails des clients gardent le nom Eonora Tech
- Le dossier de données et les réglages ne bougent pas

## [2.15.0] - 2026-12-28

### Ajouté
- Garde-manger : gazette quotidienne illustrée, trouvailles (lien, image, favori du navigateur), recette de Franck. Remplace la Veille Marché
- « Franck prépare la nuit » : réponses, relances, factures de maintenance et rendez-vous à valider, avec dix secondes pour annuler un envoi
- Corbeille : dossiers, fichiers, dépenses, notes, brouillons, tâches et rendez-vous se restaurent
- « La cuisine » : service local en TypeScript (dossier `cuisine/`), macOS 13 ou plus récent

### Modifié
- To-do, agenda et factures sans dossier sont enregistrés sur le Mac, et plus seulement dans le navigateur
- Modèles Gemini remplacés par ceux recommandés par Google

### Corrigé
- Notes rapides, suivi du temps, tri de fichiers, palette et relance par IA étaient refusés par le serveur
- Supprimer le dernier rendez-vous est bien enregistré ; la to-do change de jour à minuit, heure locale

## [2.14.0] - 2026-12-27

### Ajouté
- Nouveau design chaleureux, trois ambiances de couleurs, mode Soir et mode calme
- Accueil « Ma journée » : tâches, factures à encaisser, Franck et agenda au même endroit
- Menu avec des mots : Facturation et Franck visibles sur tous les écrans
- Franck ouvre les écrans, note des tâches perso et demande un accord avant d'agir

### Corrigé
- Franck : tâches perso perdues, numéros de facture officiels, clients aux noms proches
- Échéances décalées d'un jour, numéro de semaine de l'agenda, dates et statuts en français

### Inchangé
- Le portail client et les PDF de facture gardent leur aspect

## [2.13.27] - 2026-12-27

### Ajouté
- Application macOS autonome (.dmg) : Python inclus, puces Apple et Intel, reprise des données et réglages existants, sauvegarde avant la première ouverture
- Nouveau client : ajouter, renommer ou retirer les tâches de départ
- QR-facture : nouvel essai automatique et messages clairs

### Corrigé
- Les liens et identifiants d'un client ne sont plus perdus à l'enregistrement
- Les factures envoyées comptent partout dans les montants à encaisser
- Le lien public ne donne accès qu'au portail client

## [2.13.26] - 2026-08-17
### Clair moins corporate
- Typo Fredoka, bandeau arc-en-ciel, cartes « sticker » (bordure encre + ombre décalée colorée)
- Plus de CAPITALES grises ; KPIs, dossiers et yacht plus parlants
- **Nuit inchangé**

## [2.13.25] - 2026-08-17
### Thème clair joyeux (plus de fond blanc)
- Dégradé plein écran rose / pêche / mint / bleu ; cartes et tableaux translucides
- Plus de plaques `bg-white` en clair — le fond coloré reste visible partout
- **Nuit inchangé**

## [2.13.24] - 2026-08-17
### Thème clair plus fun
- Papier pêche `#FFF3EA`, typo Nunito (ronds), blobs rose / teal / bleu
- Cartes clients teintées, dossiers en pastilles, bouton Clair | Nuit visible (header + mobile)
- **Nuit inchangé**

## [2.13.23] - 2026-08-17
### Thème clair Modulate (Brand Guidelines)
- Palette UI : papier `#F8F7F4`, ink `#03031C`, bordure `#E0DFDB`
- Typo Inter (corps) + Roboto (titres) ; gradient rose→bleu→teal en détail
- Thème clair plus vivant (halos doux, barre signature) — **Nuit inchangé**

## [2.13.22] - 2026-08-17
### Maintenance, agenda & to-do (feedback Marion)
- Fiche maintenance : actif/inactif, choix **Offert jusqu’au** *ou* **Facturation le**, champ coût → sync calendrier (catégorie Maintenances)
- Agenda : filtre catégories + vue **Maintenances** (overview)
- To-do du jour : préremplie depuis le calendrier, catégories Rendez-vous / Client / Deadlines / Facturation / Perso
- Étapes projet renommées : Offre → Contrat → Branding → Site → Polissage → Maintenance

## [2.13.21] - 2026-08-11
### Rappel maintenance mensuel (le 25)
- Interrupteur dans le dossier **Maintenance** : rappel le 25 de chaque mois
- Bandeau clair avec la liste des clients Maintenance + coche « Fait » + **OK, c’est fait**
- Le bandeau reste du 25 à la fin du mois jusqu’à validation

## [2.13.20] - 2026-07-27
### Logo — coins disparus (cache)
- Nouveau fichier `logo-eonora-mark.png` (marque seule, alpha propre)
- Service worker `v12` : invalide l’ancien cache qui gardait le carré aux coins noirs
- Header / login / splash pointent vers la marque

## [2.13.19] - 2026-07-27
### Logo sans effet carré
- `logo-eonora.png` / `logo-marion.png` : fond transparent (plus de plaque blanche carrée dans le header)
- Source app-icon conservée : `logo-eonora-appicon.png` (PWA / icône macOS)

## [2.13.18] - 2026-07-27
### Thème Professionnel — vrai clair
- Canvas `#F8F7F4`, cartes blanches, texte charcoal, accent rose
- Kanban adapté clair/nuit via tokens CSS (`--kanban-*`)
- Thème **Nuit** inchangé

## [2.13.17] - 2026-07-27
### Professionnel — sombre profond
- Canvas `#0f0f10`, surfaces `#161616` / `#1a1a1a` (plus de gris moyen)
- Glass / cards plats et noirs ; kanban colonnes `#0c0c0c`, fiches `#1a1a1a`
- Meilleure séparation et lisibilité sur fiche client

## [2.13.16] - 2026-07-26
### Kanban — cartes lisibles
- Cartes tâches : surface `#2c2c2c`, texte clair, méta contrastée
- Accent colonne (gris / bleu / teal) + chip priorité sobre (FR)
- Colonnes plus foncées pour séparer les cartes ; flèches au survol uniquement

## [2.13.15] - 2026-07-26
### Dashboard — couleurs fiches = dossiers
- Cartes / tableau clients : accent, avatar et progression alignés sur le dossier (En cours teal, Maintenance bleu, Association sage, Prospect rose, Archivé gris)
- Palette centralisée (`FOLDER_STATUS_COLOR`) partagée avec le rail dossiers

## [2.13.14] - 2026-07-26
### Thème Professionnel — style Stability
- Canvas studio `#1e1e1e`, surfaces `#252525` / `#2c2c2c`, bordures hairline
- Typo **Archivo** (titres légers), accent CTA unique rose `#b05070`
- Moins d’ombres / glass / dégradés décoratifs sur le thème principal
- Thème **Nuit** (`#0d1329`) non modifié

## [2.13.13] - 2026-07-26
### Couleurs par étape kanban
- Roadmap : barre / icône teintées par statut (gris / bleu / teal / rose)
- Légende dans la toolbar Roadmap
- Fiche client : colonnes kanban avec accent couleur assorti

## [2.13.12] - 2026-07-26
### Roadmap — jauges lisibles
- Planifié : barre pointillée uniquement (plus de faux remplissage ~42 %)
- En cours : rempli jusqu’à la ligne « aujourd’hui » ; terminé = plein ; retard = rose
- Nouvelle création template : 1ère tâche en **doing**


## [2.13.11] - 2026-07-26
### Fix — Roadmap après création client
- Persistance des tâches template + `dueDate` via `/projects/save` (plus seulement le cache React)
- ID dossier aligné avec le backend (casse) ; retour dashboard en vue Roadmap après création

## [2.13.10] - 2026-07-26
### Roadmap — rail dossiers / clients
- Rail gauche Roadmap : filtre **dossiers** + liste **clients** (santé, prochaine échéance, tâches ouvertes)
- `ClientsFolderTree` aligné Linear (cartes/tableau)
- Tri clients par charge / échéance

## [2.13.9] - 2026-07-26
### Fond nuit `#0d1329`
- Canvas dark remplacé par bleu encre `#0d1329`
- Surfaces `#151516` / bordures `#262626` inchangées

## [2.13.8] - 2026-07-26
### Fond Charcoal Eonora
- Canvas dark `#141618` (plus chaleureux que le noir plat `#0f0f10`)
- Surfaces inchangées `#151516` / bordures `#262626`

## [2.13.7] - 2026-07-26
### Thème Linear noir (global)
- Dark par défaut (migration one-shot des installs crème)
- Canvas `#0f0f10`, surfaces `#151516`, bordures `#262626` — plus de décor spatial / glow
- Header, drawer, cartes glass, tokens slate / charcoal alignés Linear
- Clair & Magique restent sélectionnables dans Paramètres → Apparence

## [2.13.6] - 2026-07-26
### Roadmap dashboard — style Linear
- Vue **Roadmap** : rail projets + compteurs, grille mois/semaines, barres d’échéances, jalons losange, ligne aujourd’hui
- Chrome sombre façon Linear (`#151516` / `#262626`), statut tâche (todo / doing / done)
- Mode Démo enrichi pour prévisualiser sans échéances réelles

## [2.13.5] - 2026-07-25
### Santé financière — une seule page
- Vue densifiée : header + KPIs + flux + DSO/TVA/conformité en **une seule bande**
- Retards en une ligne compacte ; onglets + tableau dans le reste de l’écran (scroll interne)
- Lignes factures/dépenses plus serrées — tout tient au-dessus / dans un viewport

## [2.13.4] - 2026-07-25
### Santé financière — style Linear + Yacht Bar dashboard
- **FinanceDashboard** : header, KPIs en bandeau, onglets underline, actions sobres (`rounded-md`).
- **Compta** : compte de résultat / journaux / charges / résultat net épurés (plus de cartes colorées ni gradients).
- **Onglets** : Analytics, Temps, Trésorerie, Export, Archives — chrome Linear, accents Eonora (`#2aada0`, `#b05070`, `#4a72c4`) sur les montants.
- **Yacht Bar** : bandeau Linear pleine largeur sur le dashboard, au-dessus de la to-do du jour (progression vers 300k CHF bénéfice net). Clic → Santé financière.
- **Fiches clients** : cartes / tableau / dossiers explorateur passés au chrome Linear (plus de fond crème, avatars carrés, progression teal, toolbar épurée).
- **Audit WP** : les 4 blocs Lighthouse vides remplacés par une **synthèse prospect** (CMS, builder, plugins, risques, économie + manques SEO). Scores Lighthouse uniquement s’ils sont réellement dispo.
- **Version** : WhatsNew / BUILD_STAMP / `METTRE_A_JOUR` → **v2.13.4**.

## [2.13.3] - 2026-07-25
### Agenda Google + style Linear
- **Reconnect Google Calendar** : flux OAuth robuste (`utils/googleOAuthPopup.ts`) — nettoie les tokens périmés, détecte les popups bloquées, handshake `localStorage` si `window.opener` est null, poll `sync-status` à la fermeture. Erreurs visibles dans l’UI.
- **Agenda Linear** : toolbar underline Jour/Semaine/Mois, sidebar compacte, banners neutres, badges catégories discrets.
- Backend callback OAuth : page de succès claire + `localStorage` + `postMessage`.

## [2.13.2] - 2026-07-25
### Fiche client allégée + sync Mac
- **Fiche client** : onglets Finances et E-mails retirés (déjà absents du code ; version forcée pour les installs Mac encore sur l’ancienne UI). Facturation et mails restent accessibles via le header.
- **Header** : bouton « Replier / Déplier la barre » retiré définitivement — menu Avancé toujours visible.
- **Version** : WhatsNew / BUILD_STAMP / `METTRE_A_JOUR` alignés sur **v2.13.2**.

## [2.11.0] - 2026-07-22
### Clients explorateur & navigation allégée
- **Clients** : la page d'accueil devient un explorateur façon dossiers — arborescence à gauche (Tous, En cours, Maintenance, Association, Prospect, Archivé) avec compteur par dossier, et tableau triable à droite (client, phase, progression, tâches, deadline, santé, prochaine action, montant dû). Clic sur un dossier = filtre, clic sur une colonne = tri, clic sur une ligne = ouvre le client. Les anciennes cartes/pastilles de filtre disparaissent au profit de ce nouvel explorateur.
- **Alertes visuelles** : une fine bordure rose signale les clients en danger ou à échéance proche (≤ 7 jours), une bordure ambre les clients à surveiller.
- **Responsive** : sur mobile, l'arborescence devient une rangée de pastilles défilante, et le tableau masque « Prochaine action » / « Montant dû » pour rester lisible.
- **Navigation** : le header ne garde que le quotidien (logo, Ma journée, Agenda, Emails, Franck, Facturation, Recherche ⌘K, Paramètres). Tous les outils ponctuels (Atelier, Veille Marché, Prospection, Bibliothèque de Prompts, Notes rapides, Atelier Média, Mode Focus, Objectifs & KPIs, Briefing, Guide) sont regroupés dans un nouveau menu « Avancé ». Même logique sur mobile : section « Quotidien » visible, section « Avancé » repliée par défaut.
- **Technique** : extraction des helpers de santé projet (`getProjectHealth`, `getNextDeadline`, `getPendingAmount`, `getTotalRevenue`, `getStatusColors`) dans `utils/projectHealth.ts`, réutilisés par la fiche client et le nouveau tableau. `InvoiceBuilder` non retouché.
- Docs : section « Où trouver quoi » dans `INSTRUCTIONS_MARION.md`, nouvelle checklist `docs/QA_CLIENTS_EXPLORER.md`.

## [2.10.2] - 2026-07-22
### Unification palette Eonora — fin des incohérences
- **Cohérence visuelle** : chasse aux couleurs parasites (violets/indigos/fuchsias « IA », orangés/ambres résiduels, dégradés arc-en-ciel) sur toute l'interface. Tout le chrome de marque parle désormais la même langue Eonora : crème `#FAF7F2`, sage `#7C9A7E`, et dégradé signature `linear-gradient(120deg, #b05070 0%, #4a72c4 55%, #2aada0 100%)`.
- **Surfaces harmonisées** : header, écran de connexion/onboarding, Franck (chat + coach Focus + bouton flottant), briefing, e-mails, prospection (Apollo), bibliothèque de prompts, Code Review, WP Studio / Screenshot → Prompt, veille marché, réglages (IA & sécurité), portail client, Meeting Mode, notes rapides, timelines de projet, splash & PWA — tous alignés.
- **Garde-fou tokens** : remappage des échelles Tailwind `indigo → bleu Eonora` et `violet`/`purple`/`fuchsia → rose Eonora` (en plus de `orange → sage`) dans `index.html`. Les classes héritées restent automatiquement dans la palette ; un `from-purple-… to-indigo-…` devient rose→bleu (signature).
- **Dégradés signature** : héros, en-têtes IA et CTA phares passent tous par `bg-eonora-gradient` (120°, rose→bleu→teal).
- **Conservé volontairement** : statuts sémantiques (vert/rouge/jaune), couleurs fournisseurs remappées sur la palette (Gemini bleu, Claude rose), rotations d'avatars/catégories, et `InvoiceBuilder` (non retouché).
- Docs : section « couleurs interdites / à utiliser » ajoutée dans `docs/brand/README.md`.

## [2.10.1] - 2026-07-21
### Correctif — dégradé signature
- **Couleurs** : correction du dégradé signature Eonora qui utilisait les mauvaises teintes. Le dégradé de marque reprend désormais les couleurs exactes du logo « Eonora Tech » : `linear-gradient(120deg, #b05070 0%, #4a72c4 55%, #2aada0 100%)` (rose/plum → bleu → teal).
- **Tokens** : `--eonora-rose` (`#b05070`), `--eonora-blue` (`#4a72c4`), `--eonora-teal` (`#2aada0`) et alias Tailwind `eo-rose` / `eo-blue` / `eo-teal` ; mise à jour de `eonora-gradient`, `marion-gradient`, `sunset-gradient`.
- **Impact** : accents, logo, en-têtes de briefing, pastilles d'accentuation (Paramètres) et confettis alignés sur le bon dégradé. Fond crème (`#FAF7F2`) et boutons sage (`#7C9A7E`) inchangés. `InvoiceBuilder` non touché.

## [2.10.0] - 2026-07-20
### Refonte visuelle — charte graphique Eonora Tech
- **Identité** : application de la charte officielle Eonora Tech sur toute l'interface — fond crème ultra-épuré (`#FAF7F2`), boutons **sage** (`#7C9A7E`) et **dégradé signature** violet → bleu → cyan (`#7C3AED → #3B82F6 → #22D3EE`) pour les accents, logo et surbrillances.
- **Mode sombre** : passage à un **charbon** profond (`#1A1C20`) avec cartes contrastées (`#23262B`) et accents sage, à la place de l'ancien thème « espace » coloré (planètes masquées, étoiles atténuées).
- **Système de couleurs** : tokens centralisés (`--eonora-bg`, `--eonora-sage`, `--eonora-charcoal`, `--eonora-gradient`) et remappage de l'ancienne palette orange vers le sage — un seul changement se répercute partout (boutons, badges, survols, ombres).
- **Écran de connexion / déverrouillage** : fond crème, bouton sage, accents à jour.
- **Accent personnalisable** : la couleur d'accentuation par défaut devient le sage ; nouvelles pastilles alignées sur le dégradé (sage, violet, bleu, cyan). L'ancien orange est migré automatiquement.
- **Facturation** : l'InvoiceBuilder est laissé tel quel (à la demande de Marion) — il hérite uniquement des tokens globaux, sans refonte.
- Docs : charte graphique ajoutée dans `docs/brand/` (image + README).

## [2.9.2] - 2026-07-20
### Fiabilité suite — portail live, sécurité IA, factures PDF
- **Portail client** : bandeau live dans l'onglet Portail client — distingue « aperçu local », « lien public inactif » (tunnel coupé) et « lien public actif » (badge vert), avec vérification automatique toutes les 20 secondes (`GET /api/v1/portal/tunnel-status`).
- **IA** : Claude Opus (Code Review) masqué automatiquement tant qu'aucune clé Anthropic n'est configurée — plus de bouton ou de panneau « fantôme » pour Marion (Franck, Compétences).
- **IA** : le mode d'exécution est verrouillé sur **Cloud** — Hybride et Local sont grisés (usage avancé, pas pour Marion) ; toute ancienne préférence locale « hybrid »/« local » est ramenée à « cloud ».
- **Emails** : « Joindre facture… » génère maintenant un vrai **PDF** (numéro, client, montant, échéance, détail des prestations) au lieu d'un simple `.txt`.
- **Atelier** : infobulle clarifiée — « Outils avancés (WP Studio, refontes) », pour rappeler que ce n'est pas un usage quotidien.
- Docs : checklist QA v2.9.2, checklist Johan pour publier l'app OAuth Google, note de cadrage pour un portail 24/7 indépendant du Mac de Marion (`docs/PORTAIL_24H.md`).

## [2.9.1] - 2026-07-20
### Fiabilité : retirer le faux, clarifier l'Agenda
- **Messagerie (WhatsApp/SMS)** : retirée de l'en-tête et du menu mobile — c'était une démo 100% locale (aucun message n'était réellement envoyé). Le composant reste dans le code mais n'est plus accessible, pour éviter que Marion pense avoir envoyé un message à un client.
- **Dropbox** : carte retirée des Paramètres — le bouton « Connecter » ne faisait qu'activer un faux statut en local, sans connexion réelle. Google Drive (sauvegarde + OAuth réel) reste inchangé.
- **Agenda** : bannière de déconnexion Google Calendar reformulée (distingue « jamais connecté » de « jeton expiré, à reconnecter ») et indique quand les événements Infomaniak restent disponibles pendant la coupure Google. Le mode immersion affiche aussi l'état Google dans la liste des agendas, avec reconnexion en un clic.
- Doc : nouvelle note pour Johan sur la publication de l'app OAuth Google (Testing → Production) en cas de déconnexions fréquentes (`docs/GOOGLE_OAUTH_EONORA.md`, `docs/troubleshooting.md`, `docs/INSTRUCTIONS_MARION.md`).

## [2.9.0] - 2026-07-16
### Portail client : lien officiel (Cloudflare Tunnel)
- Nouveau : partage du portail client via un vrai lien HTTPS (Cloudflare Tunnel), sans ouvrir de port
- Sécurité : sessions du portail client stockées en base (au lieu de la mémoire), limite anti-brute-force sur le code PIN (5 essais / 15 min)
- Sécurité : les routes admin de documents du portail exigent désormais l'authentification Marion
- `LANCER_PORTAIL_PUBLIC.command` / `STOPPER_PORTAIL_PUBLIC.command` pour démarrer/arrêter le tunnel
- Message d'avertissement dans l'onglet Portail client quand le lien n'est encore qu'un aperçu local
- Nouveau guide : `docs/PORTAIL_PUBLIC.md`

## [2.8.1] - 2026-07-15
### Ma journée, Franck & Emails
- « Ma journée » : CTA Briefing / Franck / Emails, prompts rapides pré-remplis pour Franck
- Franck : les suggestions proactives (relances factures) ouvrent directement un email pré-rempli
- Correction d'un bug d'envoi de la voix / du prompt de Franck (référence cassée)
- Emails : réponse « Relancer » depuis Ma journée / Franck arrive déjà en brouillon
- Emails : bouton « Joindre facture… » pour attacher un résumé de facture ouverte
- Emails : bannière claire en cas d'erreur de connexion IMAP + icône grise si non connecté
- Guide : nouvelle section « En cas de souci » (Franck, emails, scripts .command)
- Écran « Marion ne se connecte pas » : explications plus claires et actionnables

## [2.8.0] - 2026-07-15
### Quotidien Marion
- Franck vocal + chat Gemini plus fiables
- App Bureau sans fenêtre Terminal
- Veille Marché (Gemini) réparée
- Mises à jour plus sûres (moins d’écrans blancs après MAJ)
- Fiche instructions Marion + checklist QA release

## [1.2.0] - 2025-12-06
### ✨ Nouveautés (Features)
- **Atelier Média Pro** : Refonte complète de l'outil.
  - Ajout du moteur **Pillow** (Python) pour un traitement d'image haute qualité.
  - **Détourage automatique** : Suppression du fond blanc pour créer des logos transparents.
  - **Presets intelligents** : Post Instagram, Story, Bannière LinkedIn, Header Email.
  - **Mode Custom** : Redimensionnement et conversion (WebP/PNG/JPG) sur mesure.
  - **Extracteur de Palette v2** : Analyse algorithmique des couleurs dominantes réelles.
- **Reporter de Bugs** : Ajout d'un bouton 🐞 (en bas à gauche) pour signaler les problèmes directement sur GitHub.
- **Installation** : Nouveau guide d'installation interactif (`GUIDE_INSTALLATION.html`).

### ⚡ Améliorations
- **Architecture** : Migration du serveur sur le port 5003 pour éviter les conflits système macOS.
- **Performance** : Optimisation du build Frontend (Vite/React).
- **UI** : Affichage en grille des presets de l'Atelier Média pour une meilleure lisibilité.

### 🐛 Corrections
- Correction des conflits de dépendances Storybook.
- Correction de l'affichage des caractères spéciaux dans les boutons d'action.

---

## [1.1.0] - 2025-12-05
### ✨ Nouveautés
- **File Dispatcher** : Système de tri intelligent des fichiers par IA (Gemini).
- **Importateur** : Scan automatique des dossiers du bureau.

---

## [1.0.0] - 2025-12-01
- Lancement initial de Marion CRM.
- Dashboard, Agenda, CRM Client, Facturation.
