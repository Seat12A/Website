# 2026-12-04 — Discussions simplifiées sur le site

## Objectif

Adapter la discussion d'un fact-check à l'API simplifiée de Tower (messages Markdown, réponses, réactions,
modération, fermeture), pour que l'envoi de messages ne casse pas au déploiement du nouveau Tower.

## Réalisé

- `src/components/fc/Discussion.tsx` réécrit : plus de types, onglets, compteurs, mode lent, signalement ni lien de
  source. Réactions (pastilles + palette `Popover`), modération (masquer avec motif, rétablir, fermer et rouvrir),
  saisie avec suggestions `@` (participants) et `#` (recherche de vérifications).
- `src/components/fc/MessageBody.tsx` (nouveau) : Markdown sûr (`react-markdown` 10.1.0, `remark-gfm` 4.0.1, versions
  exactes) et mentions.
- `src/components/icons.tsx` : icônes `add_reaction`, `visibility`, `visibility_off`, `lock`, `lock_open`.
- `src/lib/labels.js` : `MESSAGE_KINDS`, `RESPONSES`, `REPORT_REASONS` supprimés ; erreurs `TWR-DSC-004/007/009`
  retirées, `013` et `014` ajoutées, `001` et `003` réécrites.
- `tools/tower-mock.js` : nouveau format, routes de réactions, masquage, rétablissement, fermeture ;
  `MOCK_MODERATOR=1`. `tools/participation.js` : parcours mis à jour (Markdown, mention, réaction, modération).
- Docs : `docs/api-tower.md` §3.5, `docs/fact-checks.md`, `docs/tower/README.md`.

## Décisions

- Palette de 8 réactions en un clic (👍 ❤️ 😂 😮 🤔 👀 ✅ 🙏) ; Tower accepte tout emoji, le site n'en propose pas
  d'autre pour l'instant.
- Suggestions `@` limitées aux participants du fil (pas d'annuaire public des comptes dans l'API).
- Pas d'images dans les messages (texte alternatif seulement), titres Markdown rendus en gras.

## Vérifications

- `node tools/participation.js` (doublure de Tower, aucun appel réel) : toutes les étapes passent, aucune erreur de
  console. Capture `tools/captures/participation-discussion.png` relue.
- `npm run build` : vert.
- Pas testé contre le vrai Tower (le nouveau n'est pas déployé).

## Points ouverts

- Ordre de déploiement : nouveau Tower, puis le site aussitôt (le site n'envoie plus `kind`, que l'ancien Tower exige).
- Saisie `#` testée seulement à la main dans le code, pas dans le parcours automatique.
