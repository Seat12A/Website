# Documentation de Tower pour la refonte du site

Copie des pages de documentation de **12A Tower** (dépôt `seat12a/tower`, dossier `docs/`)
utiles pour implémenter la refonte côté site : connexion et comptes, rôles et
permissions, nouveau circuit des cases, discussions, quotas, erreurs. Copiées le
2026-12-05 depuis `main` (commit `96edd5e`). **La source de vérité reste le dépôt Tower** :
en cas de doute ou de différence, c'est sa version qui compte. Les liens vers des pages
non copiées ici renvoient à `seat12a/tower/docs/`.

`../api-tower.md` reste la référence du site sur ce qui est **en production** ; ce dossier
décrit l'API **complète** de la refonte (une partie n'est peut-être pas encore déployée :
vérifier sur `https://api.seat12a.org`).

> **Discussions** : le site suit la version simplifiée (2026-12-04) depuis
> `Discussion.tsx` du même jour. Il n'est **pas** compatible avec l'ancien Tower (qui exige
> `kind`) : déployer le nouveau Tower d'abord, puis le site juste après.

| Page | Utile pour |
|---|---|
| [api.md](api.md) | **Vue d'ensemble de tous les endpoints** : permissions, règles, codes d'erreur par endpoint |
| [api-reference.md](api-reference.md) | **Détail exact de chaque endpoint**, généré depuis le code : paramètres et contraintes, corps de requête, champs de chaque réponse avec leur type |
| [error-handling.md](error-handling.md) | Format commun des erreurs (`{error: {code, message, details, request_id}}`) |
| [auth.md](auth.md) | Connexion (X, Discord, Google, Apple, GitHub, e-mail, clé d'accès), sessions et cookies, session sécurisée (WebAuthn, TOTP), rôles et permissions à trois états, restriction des comptes |
| [cases.md](cases.md) | Circuit des cases : statuts, file, instruction à charge et à décharge, contributions, verdicts, relecture, corrections, visibilité |
| [discussions.md](discussions.md) | Discussions : messages Markdown, réponses, mentions `<@id>` et `<#id_court>`, réactions, modération, fermeture |
| [quotas.md](quotas.md) | Quotas quotidiens par compte (demandes, contributions, messages…) et réponse 429 |
| [errors.md](errors.md) | Catalogue des codes d'erreur `TWR-*` (statut HTTP, sens) à afficher ou traiter |
| [events.md](events.md) | Événements (flux SSE `/v1/events`, réservé aux clients autorisés) |
| [badges.md](badges.md) | Badges de vérification (lecture publique, demandes, signalements) |
| [mcp.md](mcp.md) | Serveur MCP et OAuth : utile pour une page « connecter son assistant » |
| [methodologie.md](methodologie.md) | La méthode (quatre verdicts, contexte, vocabulaire d'incertitude) : textes et libellés du site |
| [objectivite.md](objectivite.md) | Critères d'objectivité (fait établi, pas de faux équilibre) |
| [strategie.md](strategie.md) | Stratégie de la refonte : rôles, permissions, connexion, discussions, MCP |
| [plan-refonte.md](plan-refonte.md) | Plan des six sessions de la refonte et ce qui reste à faire côté site (section « Hors de ce dépôt ») |

Pour mettre à jour ce dossier : recopier ces fichiers depuis `seat12a/tower/docs/` (et
`docs/factcheck/objectivite.md`). `api-reference.md` y est régénéré à chaque changement
de l'API (`uv run tower api reference`).
