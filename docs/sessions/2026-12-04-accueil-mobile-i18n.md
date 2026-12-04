# 2026-12-04 — Accueil : téléphone et i18n

## Objectif
Corriger l'animation de l'accueil sur téléphone (nuages coupés par des lignes droites) et passer les textes de
l'accueil et de la 404 en clés i18n.

## Réalisé
- Causes et correctifs : `docs/accueil.md`, section « Téléphone ». Bruit étiré en portrait (`kx`), hauteur instable de
  la barre d'adresse (`viewport.js`).
- `home.json` / `lost.json` (fr, en), `Nav.astro` traduit, accueil et 404 en `forceDark`.
- `tools/captures.js` : `PORT` (astro dev), `MOBILE`, `DPR`, `LANGUE`, `PREFIXE`, `ATTENTE`.

## À vérifier par Jules, à l'œil
Fluidité du défilement sur un vrai téléphone (barre d'adresse qui se masque), nuages sans bords droits, précision du
GPU mobile (non testable en émulation).
