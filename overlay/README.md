# Nexus — espace personnel

Nexus est une application web personnelle organisée autour de 100 modules, avec stockage local dans IndexedDB.

## Fonctionnalités

- **Tableau de bord** : bibliothèque de modules, activation, ordre et taille des modules actifs.
- **Édition** : éditeur de texte riche, Markdown, éditeur par blocs avec menu `/`.
- **Tableur** : classeur multi-feuilles, 26 colonnes, 1 000 lignes par feuille, formules et export CSV.
- **Données** : base personnalisable, import/export CSV, filtres, tableaux croisés et graphiques.
- **Organisation** : tâches, Kanban, calendrier, Gantt, contacts, favoris et formulaires.
- **Finance** : budget, revenus, dépenses, devis, factures PDF, portefeuille et convertisseur à taux manuel.
- **Apprentissage** : fiches de révision, quiz, vocabulaire et conjugaison.
- **Bien-être** : suivi du sommeil, sport, alimentation, humeur, hydratation, respiration et méditation.
- **Créativité** : code, palette, idées, storyboard, univers et outils d’écriture.
- **Médias** : fichiers, photos et notes vocales stockés localement.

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

## Données et confidentialité

- Les données des modules sont conservées dans IndexedDB sur l'appareil.
- Aucun compte ni serveur Nexus n'est nécessaire pour utiliser les modules locaux.
- Le tableau de bord propose une sauvegarde JSON complète et sa restauration.
- Les fichiers et photos importés restent dans le navigateur ; leur taille est limitée à 5 Mo par fichier.
- Le convertisseur de devises et le portefeuille utilisent des valeurs saisies manuellement : aucun cours financier n'est actualisé automatiquement.
- Les alarmes ne peuvent se déclencher que lorsque Nexus reste ouvert. Les notifications dépendent des autorisations du navigateur.
- Les notes vocales nécessitent l'autorisation du microphone et un navigateur compatible.

**Important :** une suppression des données du navigateur peut effacer les données Nexus. Exportez régulièrement une sauvegarde JSON et conservez-la dans un emplacement sûr.
