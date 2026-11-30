# Iris

Vitrine et socle Astro pour l'intendance de résidences secondaires. Les pages sont des fichiers statiques. Les routes `/api` passent par un Worker Cloudflare léger (`worker/index.ts`), déjà branché en local pendant `npm run dev`.

## Lancer

```bash
npm install
npm run dev
```

Le site local s'ouvre sur `http://localhost:4321`.

```bash
npm run build
npm run preview
```

`npm run build` produit `dist/`. `npm run preview` sert ce build.

## Déployer

Le fichier `wrangler.jsonc` publie `dist/` comme assets et `worker/index.ts` pour `/api/*` seulement. Deux chemins :

- Relier le dépôt GitHub dans Cloudflare Workers Builds : commande de build `npm run build`, déploiement via Wrangler.
- Ou le workflow `.github/workflows/deploy.yml`, avec les secrets `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID`.

```bash
npm run deploy
```

L'URL publique se règle avec `PUBLIC_SITE_URL` (voir `.env.example`). Elle sert au lien canonique et au QR code.

## Où modifier le contenu

- Marque, e-mail, téléphone, URL : `src/config/site.ts`
- Prestations et formules : `src/config/services.ts`
- Réseaux sociaux : `src/config/social.ts`
- Vidéos : `src/config/media.ts`

## Arborescence

```text
src/components/ui        composants réutilisables (marque, QR, vidéo, boutons)
src/components/vitrine   sections de la page d'accueil
src/config               contenus centralisés
src/layouts              gabarit des pages
src/lib                  QR code et URL de lecteur vidéo
src/modules              estimation, devis, espace client, admin, Resend, paiement
src/pages                accueil et pages prévues
src/server               routeur /api partagé
src/types                contrats des futurs modules
worker/index.ts          entrée Cloudflare, délègue /api au routeur
```

Les `POST /api/contact`, `/api/estimation`, `/api/webhooks/resend` et `/api/webhooks/paiement` répondent `501` tant que Resend, le calcul et le paiement ne sont pas branchés. Un `GET` décrit l'emplacement.
