# CLAUDE.md

Guide pour Claude Code sur ce dépôt.

## Vue d'ensemble

Portfolio de Thomas De Sousa, direction **« Bloc »** : fond crème, gros contours
noirs, ombres dures, titres en police pixel, une carte colorée par projet avec
une icône pixel 12×12. 46 projets : 27 open-source (lien GitHub) et 19 privés
(lien vers leur site public s'il existe, sinon pas de lien). HTML/CSS/JS
vanilla, **aucune dépendance, aucun build**.

Production : **https://zeffut.fr** (Vercel). **Tout push sur `main` déploie en production.**

Objectif : le visiteur finit sur `github.com/Zeffut` ou sur le site d'un projet.
L'événement PostHog `outbound_click` porte `destination: 'github'` ou le domaine visité.

## Fichiers

- `index.html` : page unique, cartes statiques avec leurs SVG inline (lisible sans JS).
- `style.css` : thème clair unique (le sombre a été abandonné : il rendait mal avec les couleurs), grille, animations.
- `script.js` : chargé dans `<head>` (pose la classe `js`), recherche, filtres domaine et accès,
  animations au clic, titre lettre par lettre, sons 8-bit (Web Audio, aucun fichier, coupure mémorisée dans `localStorage`).
- `fonts/` : Silkscreen et Space Grotesk auto-hébergées (OFL), car la CSP n'autorise que `font-src 'self'`.
- `404.html` · `vercel.json` (CSP, en-têtes, caches).

## Ajouter un projet

Dupliquer un `.card` de `#grid` dans `index.html` :
- `<a>` avec `href` (GitHub ou site) si un lien existe, sinon `<button type="button">` ;
- `data-cat` (`ia`, `auto`, `web`, `outils`, `mc`), `data-acc` (`pub`, `site`, `priv`),
  `data-k` (animation de l'icône : `jump`, `spin`, `shake`, `blink`, `dash`, `grow`) ;
- classe de couleur `c1`–`c6`, en alternance avec la carte voisine ;
- badge `<span class="badge">Privé</span>` pour un projet privé, texte d'action
  `code →`, `le site ↗` ou `code privé` ;
- icône : SVG `viewBox="0 0 12 12"`, deux chemins de pixels (blanc puis noir).

Les cartes « À la une » existent deux fois : dans `.feats` (classe `feat`) et dans
`#grid` (classe `dup`, affichée seulement quand un filtre est actif).
Mettre à jour les compteurs (chips, méta description, `og:description`, sous-titre)
et le jeton `?v=AAAA-MM-JJ`, identique pour `style.css` et `script.js`.

## Règles

- Projets **privés** : jamais de lien vers un dépôt privé ; lien seulement vers un site public du projet.
- **Aucun chiffre inventé** (étoiles, utilisateurs…). Descriptions factuelles.
- **L'établissement scolaire n'est jamais nommé** (contenu, métadonnées, fichiers
  servis). « ESIEE Salles » reste le nom du projet.
- **Pas de CV ni de numéro de téléphone** publiés.
- **CSP sans `'unsafe-inline'`** : le seul script inline (snippet PostHog) est
  autorisé par empreinte SHA-256 dans `vercel.json` ; le modifier impose de la recalculer.
- Pas de style inline (`style-src 'self'`) : passer par des classes. Les variables
  CSS par élément (`--i` pour les cascades) sont posées en JS via `style.setProperty`.
- Animations coupées par `prefers-reduced-motion` ; sans JS, rien n'est masqué.
- Analytics : PostHog seul, super-propriété `app: 'portfolio'` à conserver.

## Vérification

`python3 -m http.server 8017`, puis contrôle au navigateur : console sans
erreur, mobile et bureau, recherche, filtres (domaine et accès), clic sur une
carte (animation et son), bouton « Son », `/404.html`.
