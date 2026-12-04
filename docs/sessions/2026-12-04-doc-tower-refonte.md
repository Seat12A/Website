# 2026-12-04 — Documentation de Tower pour la refonte

## Objectif
Demande de Jules : rassembler dans un dossier toute la documentation de Tower utile pour
implémenter la refonte côté site (pas seulement la messagerie).

## Réalisé
- `docs/tower/` : copie de 13 pages de `seat12a/tower/docs/` (commit `b594e26`) : `api.md`,
  `auth.md`, `cases.md`, `discussions.md`, `quotas.md`, `errors.md`, `events.md`,
  `badges.md`, `mcp.md`, `methodologie.md`, `objectivite.md`, `strategie.md`,
  `plan-refonte.md`, avec un `README.md` (rôle de chaque page, source de vérité, mise à jour).
- `docs/README.md` : lien vers le dossier.
- Ajout de `api-reference.md` (référence générée de l'API, champ par champ) et de
  `error-handling.md` (format des erreurs), copie mise à jour au commit `fdbfda1`.

## Décisions
- Copies et non résumés : la doc de Tower est précise et tenue à jour ; un résumé
  divergerait. Tower reste la source de vérité.

## Vérifications
- Aucun code modifié ; pas de build nécessaire.

## Points ouverts / suite
- `src/components/fc/Discussion.tsx` et `docs/api-tower.md` (§3.5) suivent l'ancienne API
  des discussions, retirée de Tower : à adapter (messages simples, réponses, mentions,
  réactions, fermeture) avant que ce Tower soit déployé, sinon l'envoi de messages échoue.
