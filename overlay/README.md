# Nexus — espace personnel

Nexus est une application web personnelle organisée autour de 100 modules, avec stockage local dans IndexedDB.

## Fonctionnalités

- **Tableau de bord** : bibliothèque de modules, activation, ordre et taille des modules actifs.
- **Notes rapides et bloc-notes** : sauvegarde automatique des notes rapides, recherche, tags, épinglage, archivage, restauration et export Markdown.
- **Agenda et suivi** : vues calendrier mois/semaine/jour, planning hebdomadaire, routines à cocher, habitudes quotidiennes/hebdomadaires avec séries, chronomètre d’activité avec tours et tableau d’épingles.
- **Édition** : éditeur riche (titres H1–H6, couleurs, surlignage, liens, images, tableaux, checklists, alignement, recherche/remplacement, commentaires et exports PDF/DOCX/HTML/Markdown), Markdown et éditeur par blocs avec menu `/`, glisser-déposer, blocs images, tableaux et sections repliables.
- **Code** : éditeur local avec coloration syntaxique Prism.
- **Tableur** : classeur multi-feuilles, 52 colonnes (A–AZ), 1 000 lignes par feuille, formules françaises, mise en forme, tri, filtres, graphiques et import/export CSV/XLSX.
- **Données** : base personnalisable, import/export CSV, filtres, tableaux croisés et graphiques.
- **Organisation** : tâches, Kanban glisser-déposer, calendrier, Gantt, contacts, favoris, formulaires multi-types, étiquettes et archivage/restauration.
- **Finance** : budget, revenus, dépenses, devis et factures multi-lignes avec PDF, portefeuille et convertisseur à taux manuel.
- **Apprentissage** : fiches de révision, quiz, vocabulaire et conjugaison.
- **Bien-être** : suivi du sommeil, sport, alimentation, humeur, hydratation, respiration et méditation.
- **Créativité** : cartes mentales hiérarchiques, brainstorming, moodboards illustrés, palette, storyboard, univers et outils d’écriture.
- **Médias** : capture d’écran, presse-papiers, fichiers, photos et notes vocales stockés localement.

## Démarrer

Prérequis : Node.js 20 ou version compatible et npm.

```bash
npm install
npm run dev
```

## Vérifications

```bash
npm run lint
npm test
npm run build
```

La CI GitHub exécute automatiquement ces vérifications après chaque modification du dépôt.

## Choix techniques et sécurité

- Les formulaires dynamiques valident les champs avec **Zod 4** et exportent les réponses en CSV.
- Les classeurs utilisent **ExcelJS** pour importer/exporter les fichiers XLSX ; le paquet historique `xlsx` a été écarté à cause de vulnérabilités connues.
- L’export PDF du traitement de texte combine **jsPDF** et **html2canvas** pour conserver la mise en page.
- **React Router 7** remplace la branche 6 initiale afin d’utiliser une version corrigée des avis de sécurité ; les routes restent en mode déclaratif.
- Le contrôle CI vérifie les dépendances de production, le serveur de développement, les tests, le build et les fichiers du service worker PWA.

## Installation de l’application

Nexus inclut un manifeste PWA et un service worker avec cache hors ligne. Après publication sur une adresse HTTPS et un premier chargement en ligne :
- **iPhone/iPad** : ouvrir l’adresse dans Safari, toucher Partager, puis « Sur l’écran d’accueil ».
- **Android** : utiliser « Installer l’application » ou « Ajouter à l’écran d’accueil » dans le menu du navigateur.

Les mises à jour sont appliquées automatiquement. Les données restent stockées localement sur l’appareil.

## Données et confidentialité

- Les données des modules sont conservées dans IndexedDB sur l'appareil.
- Aucun compte ni serveur Nexus n'est nécessaire pour utiliser les modules locaux.
- Le tableau de bord propose une sauvegarde JSON complète et sa restauration.
- Les fichiers et photos importés restent dans le navigateur ; leur taille est limitée à 5 Mo par fichier.
- Le convertisseur de devises et le portefeuille utilisent des valeurs saisies manuellement : aucun cours financier n'est actualisé automatiquement.
- Les alarmes ne peuvent se déclencher que lorsque Nexus reste ouvert. Les notifications dépendent des autorisations du navigateur.
- Les notes vocales nécessitent l'autorisation du microphone et un navigateur compatible.

**Important :** une suppression des données du navigateur peut effacer les données Nexus. Exportez régulièrement une sauvegarde JSON et conservez-la dans un emplacement sûr.
