# Nexus — espace de travail personnel

Nexus est une application web personnelle organisée autour de **100 modules**, avec stockage local dans IndexedDB. L'application est conçue comme une PWA installable et utilisable hors ligne après son premier chargement et la mise en cache des ressources.

## Principes

- **Local-first** : les données de travail restent dans le navigateur, sur l'appareil.
- **Sans compte ni backend Nexus obligatoire** : les fonctions principales ne dépendent pas d'un service cloud.
- **Modulaire** : activation, désactivation, ordre et taille des modules actifs depuis le tableau de bord.
- **Synchronisation entre onglets** : les écritures IndexedDB sont diffusées avec `BroadcastChannel`; les vues concernées relisent les données locales.
- **Sauvegarde** : export JSON complet de la base et restauration depuis une sauvegarde.
- **Chargement différé** : les interfaces de modules sont chargées à la demande afin de limiter le JavaScript initial.

## Fonctionnalités

- **Tableau de bord** : bibliothèque de modules, cartes actives avec interface intégrée, activation, ordre et taille des modules.
- **Notes rapides et bloc-notes** : sauvegarde automatique, recherche, tags, épinglage, archivage, restauration et export Markdown.
- **Agenda et suivi** : vues calendrier mois/semaine/jour, planning hebdomadaire, routines, habitudes avec séries, chronomètre d'activité avec tours et tableau d'épingles.
- **Édition** : éditeur riche (titres H1–H6, couleurs, surlignage, liens, images, tableaux, checklists, alignement, recherche/remplacement, commentaires et exports PDF/DOCX/HTML/Markdown), Markdown et éditeur par blocs avec menu `/`, glisser-déposer, blocs images, tableaux et sections repliables.
- **Code** : éditeur local avec coloration syntaxique Prism.
- **Tableur** : classeur multi-feuilles, 52 colonnes (A–AZ), 1 000 lignes par feuille, formules françaises, mise en forme, tri, filtres, graphiques et import/export CSV/XLSX.
- **Données** : base personnalisable, import/export CSV, filtres, tableaux croisés et graphiques.
- **Organisation** : tâches, Kanban glisser-déposer, calendrier, Gantt, contacts, favoris, formulaires multi-types, étiquettes et archivage/restauration.
- **Finance** : budget, revenus, dépenses, devis et factures multi-lignes avec PDF, portefeuille et convertisseur à taux manuel.
- **Apprentissage** : fiches de révision, quiz, vocabulaire et conjugaison.
- **Bien-être** : suivi du sommeil, sport, alimentation, humeur, hydratation, respiration et méditation.
- **Créativité** : cartes mentales hiérarchiques, brainstorming, moodboards illustrés, palette, storyboard, univers et outils d'écriture.
- **Médias** : capture d'écran, presse-papiers, fichiers, photos et notes vocales stockés localement.
- **Recherche globale** : recherche dans les tables IndexedDB et les données imbriquées des modules, regroupement par module et recherche insensible aux accents.
- **Notifications** : centre local avec historique, compteur de non-lues, lecture/suppression et toasts ; les alarmes et le minuteur peuvent aussi utiliser les notifications système du navigateur.

## Démarrer

Prérequis : Node.js 20 ou version compatible et npm.

```bash
npm install
npm run dev
```

## Vérifications

```bash
npm run format
npm run format:check
npm run lint
npx tsc --noEmit
npm test
npm run build
npm run preview
```

La CI GitHub exécute les contrôles de formatage, ESLint, TypeScript, les tests, le rendu des 100 interfaces de modules, le build de production et l'aperçu PWA.

## Choix techniques et sécurité

- React 18.3, TypeScript, Vite 6 et Tailwind CSS 3.
- **React Router 7.18.x**, version corrective actuelle, compatible avec les routes et composants utilisés par Nexus.
- Zustand et Dexie / IndexedDB.
- Les formulaires dynamiques valident les champs avec Zod 4 et exportent les réponses en CSV.
- Les classeurs utilisent **ExcelJS** pour importer/exporter les fichiers XLSX ; le paquet historique `xlsx` a été écarté à cause de vulnérabilités connues dans les versions concernées.
- L'export PDF du traitement de texte combine jsPDF et html2canvas.
- TipTap, HyperFormula, PapaParse, Recharts, dnd-kit, Vitest, Testing Library, ESLint et Prettier.
- Vite PWA / Workbox pour le manifeste et le cache hors ligne.

ExcelJS est chargé à la demande lors des opérations XLSX, et les bibliothèques PDF/DOCX sont chargées lors de l'export correspondant.

## Installation de l'application

Nexus inclut un manifeste PWA et un service worker avec cache hors ligne. Après publication sur une adresse HTTPS et un premier chargement en ligne :

- **iPhone/iPad** : ouvrir l'adresse dans Safari, toucher Partager, puis « Sur l'écran d'accueil ».
- **Android** : utiliser « Installer l'application » ou « Ajouter à l'écran d'accueil » dans le menu du navigateur.

Les mises à jour du service worker sont appliquées lorsque le navigateur détecte une nouvelle version ; un rechargement peut être nécessaire.

## Données et confidentialité

- Les données des modules sont conservées dans IndexedDB sur l'appareil.
- Aucun compte ni serveur Nexus n'est nécessaire pour utiliser les modules locaux.
- Le tableau de bord propose une sauvegarde JSON complète et sa restauration.
- Les fichiers et photos importés restent dans le navigateur ; leur taille est limitée à 5 Mo par fichier.
- Le convertisseur de devises et le portefeuille utilisent des valeurs saisies manuellement : aucun cours financier n'est actualisé automatiquement.
- Le centre de notifications local fonctionne sans permission système ; les notifications natives dépendent des autorisations du navigateur.
- Les alarmes et minuteurs ne peuvent pas garantir une exécution lorsque Nexus est complètement fermé.
- Les notes vocales nécessitent l'autorisation du microphone et un navigateur compatible.

**Important :** une suppression des données du navigateur peut effacer les données Nexus. Exportez régulièrement une sauvegarde JSON et conservez-la dans un emplacement sûr.
