# DesignCollab — Édition Bureau

Espace de travail pour studio créatif : projets, tâches, fichiers et clients réunis dans une seule interface, en français. Les données sont partagées par toute l’équipe et enregistrées côté serveur.

## Fonctionnalités

- **Connexion Google** — La porte principale du studio : OpenID Connect Google (compte Gmail), avec une session signée par le Worker lui-même. Aucun mot de passe stocké.
- **Freebuff en second** — Un bouton distinct permet aussi d’entrer via Sign in with Freebuff (GitHub, Apple) ; ce n’est plus le chemin principal.
- **Accès sur approbation** — Un nouveau compte n’obtient aucun accès tant qu’un administrateur ne l’a pas approuvé depuis Paramètres → Membres ; un accès peut être révoqué à tout moment, et l’administration se délègue en nommant un membre approuvé administrateur (puis en retirant ce rôle).
- **Tableau de bord** — statistiques, projets en cours, calendrier des échéances, activité de l’équipe.
- **Projets** — cartes, progression, fiches détaillées avec commentaires et éléments liés.
- **Tâches** — tableau kanban en trois colonnes, déplacement par glisser-déposer, fiche de tâche.
- **Fichiers** — téléversement réel, aperçu des images, téléchargement des livrables.
- **Clients** — répertoire, contacts et projets rattachés.
- **Paramètres** — profil, préférences, export JSON des données et déconnexion.

## Architecture

| Couche | Technologie |
| --- | --- |
| Interface | React 18 + TypeScript, CSS écrit à la main (aucun framework UI) |
| Build | Vite 5 pour le client, esbuild pour le Worker |
| Serveur | Cloudflare Worker (`server/worker.js`) servi par Sites |
| Données | D1 (espace de travail partagé, membres, fichiers) |
| Fichiers | R2 (objets téléversés, 25 Mo max par fichier) |
| Auth | `@freebuff/auth` — OIDC + PKCE, sans secret |

Le Worker sert l’interface statique et expose une API :

```
GET    /api/bootstrap     profil, rôle, révision et données de l’espace
PUT    /api/workspace     enregistrement (révision vérifiée, conflits en 409)
POST   /api/files         téléversement (multipart)
GET    /api/files/:id     téléchargement / aperçu
DELETE /api/files/:id     suppression (objet R2, entrée uploads, références)
GET    /api/export        export JSON complet
GET    /api/members       comptes du studio et leur statut (administrateur)
POST   /api/members/action approuver, révoquer, nommer ou rétrograder (administrateur)
GET    /api/health        sonde
```

Toute route `/api/*` exige une session : sans cookie valide la réponse est `401`. Un compte dont l’accès est `pending` reçoit `403` sur toutes les routes de données et une page d’attente dans l’interface ; le premier compte du studio devient administrateur et actif. Les écritures vérifient l’origine (`isSameOriginRequest`) et renvoient `403` sinon. Chaque enregistrement porte un numéro de révision : une écriture concurrente reçoit `409` et le client recharge l’état serveur.

Le premier visiteur à se connecter initialise l’espace avec le jeu de données de démonstration et devient administrateur. Les comptes suivants restent en attente jusqu’à approbation ; une fois approuvés ils apparaissent dans l’équipe du studio à leur prochaine connexion, et disparaissent si leur accès est révoqué.

## Démarrage

```bash
npm install
npm run dev:worker   # API + interface sur http://127.0.0.1:8787
npm run dev          # UI seule avec rechargement à chaud (proxy vers 8787)
npm run build        # TypeScript + build client + bundle Worker
```

`npm run dev:worker` construit le bundle du Worker puis démarre `wrangler dev` avec une base D1 et un bucket R2 locaux, et le client OIDC de développement (`wrangler.local.jsonc`). Les données locales vivent dans `.wrangler/` et se réinitialisent en supprimant ce dossier.

La connexion locale passe par `http://127.0.0.1:8787` : le client OIDC de développement est enregistré sur cette origine précise, pas sur le port 5173.

## Configurer la connexion Google

La connexion Google demande un client OAuth de votre propre projet Google Cloud (Console → API et services → Identifiants → ID client OAuth, type « Application Web »).

Variables à renseigner :

| Variable | Où | Rôle |
| --- | --- | --- |
| `GOOGLE_CLIENT_ID` | secret/variable | ID client public du projet Google |
| `GOOGLE_CLIENT_SECRET` | secret | secret client Google |
| `SESSION_SECRET` | secret | chaîne aléatoire servant à signer le cookie de session (`dc_session`) |
| `APP_ORIGIN` | injecté par Sites | origine canonique, utilisée pour l’URI de redirection |

URI de redirection à déclarer dans Google Cloud (une par environnement) :

```
https://designcollab-83mvuj.freebuff.site/auth/google/callback
http://127.0.0.1:8787/auth/google/callback     (développement local)
```

Sur Sites : Sites → Secrets pour `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` et `SESSION_SECRET`, puis redéployer. Tant que `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` manquent, `/auth/google/start` renvoie vers `/?auth=unconfigured` et la page de connexion l’explique ; Freebuff reste utilisable.

Détails du flux : authorization code + PKCE (`S256`), `state` aléatoire vérifié via un cookie signé de 10 minutes, échange du code côté Worker, contrôle de `iss`/`aud`/`exp` de l’`id_token`, puis cookie `dc_session` HttpOnly `SameSite=Lax` (30 jours), signé en HMAC-SHA256 avec `SESSION_SECRET`. La déconnexion efface ce cookie (`POST /auth/signout`) avant celui de Freebuff.

## Déploiement

Le site est publié sur Cloudflare Workers via Sites : `npm run build`, puis le manifeste `sites.json` envoie `dist/` (interface) et `dist-worker/worker.js` (API). `spa` doit rester à `false` : les routes `/auth/google/*`, `/auth/freebuff/*` et les liens profonds doivent atteindre le Worker, sinon la couche d’assets les remplace par `index.html`. Les variables `FREEBUFF_CLIENT_ID`, `FREEBUFF_ISSUER` et `APP_ORIGIN` sont injectées au déploiement ; les liaisons `DB` et `FILES` sont provisionnées par environnement.

## Passer à votre propre bucket R2

Par défaut les fichiers vont dans la liaison `FILES` (1 Go par environnement). Quatre variables suffisent à basculer stockage, téléversement et téléchargement vers un bucket de votre compte Cloudflare :

| Variable | Rôle |
| --- | --- |
| `R2_ACCOUNT_ID` | identifiant de compte (Dashboard → R2 → Account ID) |
| `R2_ACCESS_KEY_ID` | token API R2, permission *Object Read & Write* |
| `R2_SECRET_ACCESS_KEY` | secret de ce token |
| `R2_BUCKET` | nom du bucket, par exemple `designcollab-files` |

Tant que l’une des quatre est vide, le Worker reste sur la liaison `FILES` : rien ne casse, `/api/files/presign` répond `409 Stockage externe non configuré`. Dès qu’elles sont présentes, le mode change au déploiement suivant (Sites → Secrets, puis redéployer).

**CORS du bucket** (Dashboard → R2 → votre bucket → Settings → CORS Policy) — sans lui le navigateur ne peut pas envoyer les fichiers :

```json
[
  {
    "AllowedOrigins": [
      "https://designcollab-83mvuj.freebuff.site",
      "http://127.0.0.1:8787"
    ],
    "AllowedMethods": ["PUT", "GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

Ce qui tourne alors :

1. `POST /api/files/presign` (session requise, même origine) renvoie une URL PUT signée de 15 minutes et la clé `uploads/<id>/<nom>`.
2. Le navigateur envoie les octets **directement à R2** — ils ne passent pas par le Worker.
3. `POST /api/files/complete` vérifie l’objet (HEAD), refuse au-delà de 25 Mo, puis écrit la ligne `uploads` avec la taille réelle.
4. `GET /api/files/:id` répond `302` vers une URL GET signée de 5 minutes : R2 sert le fichier, avec son type et son nom d’origine.
5. `DELETE /api/files/:id` supprime l’objet (DELETE signé), la ligne `uploads` et les références dans l’espace de travail — même comportement qu’en mode liaison.

Limite connue : un téléversement interrompu entre les étapes 2 et 3 peut laisser un objet sans ligne `uploads`. Il n’est pas nettoyé automatiquement ; utilisez une règle de cycle de vie R2 sur le préfixe `uploads/` si cela devient gênant.

## Limites connues

- Pas de temps réel : les modifications des autres membres apparaissent au rechargement de la page.
- Rôles : `owner` et `member` sont gérés côté serveur ; le statut `viewer` (lecture seule) existe dans le contrôle d’écriture mais aucune interface ne permet encore de l’attribuer.
- Les invitations ne sont pas envoyées par e-mail : la personne se connecte, puis un administrateur approuve son compte.
- Les commentaires et l’activité sont partagés, mais il n’y a pas de notifications.
