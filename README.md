# DesignCollab — Édition Bureau

Espace de travail pour studio créatif : projets, tâches, fichiers et clients réunis dans une seule interface, en français.

## Fonctionnalités

- **Tableau de bord** — statistiques, projets en cours, calendrier des échéances, activité de l'équipe.
- **Projets** — cartes, progression, fiches détaillées avec commentaires et éléments liés.
- **Tâches** — tableau kanban en trois colonnes, fiche de tâche avec statut, priorité et assignation.
- **Fichiers** — bibliothèque par type, aperçu et détails.
- **Clients** — répertoire, contacts et projets rattachés.
- **Paramètres** — profil, préférences et déconnexion.

## Démarrage

```bash
npm install
npm run dev      # http://127.0.0.1:5173
npm run build    # vérification TypeScript + build de production
npm run preview  # prévisualisation du build
```

Compte de démonstration : `camille@designcollab.app` / `designcollab`

## Stack

React 18, TypeScript, Vite 5, CSS écrit à la main (aucun framework UI).

## Données

Aucun serveur ni base de données : les données vivent dans le `localStorage` du navigateur, donc chaque visiteur part du jeu de démonstration. Les données enregistrées sous l'ancienne clé `designcollab.data.v1` sont reprises automatiquement dans `designcollab.data.v2` au premier chargement.

## Déploiement

Le site est publié en statique sur Cloudflare Workers : `npm run build`, puis le dossier `dist` est servi par `worker.js` (voir `sites.json`).
