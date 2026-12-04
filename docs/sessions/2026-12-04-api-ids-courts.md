# Session du 04/12/2026 — nouvelle doc de l'API : identifiants courts

## Demande de Jules

« Il y a des modifications sur l'API, voici la nouvelle documentation. » (doc de la gate de Tower, collée dans la
conversation.)

## Ce qui change pour le site

- **Identifiant d'un case : l'id court** (`short_id`, `fbaa8363`), celui des posts X et du bot. Correspondance exacte.
  L'UUID reste accepté pendant la transition.
- **Nouveau en lecture publique** : la discussion d'un case (`GET /v1/cases/{id}/discussion`) et le journal des
  corrections (`GET /v1/corrections`). Écrire dans une discussion ou demander un fact-check demande un compte connecté.
- Le reste de la doc (comptes, rôles, badges, ops, MCP…) ne concerne pas les pages publiques actuelles.

## Ce qui a été fait

- `src/lib/tower.js` : **repli sur les anciennes routes retiré** (la production sert `search`, `stats`, `details`
  depuis le 25/11 ; sa détection reposait sur l'erreur `path.public_id`, devenue `path.case_id`, donc elle ne marchait
  plus). `CASE_ID` : ce que Tower accepte comme id. Le drapeau `legacy` est retiré partout (`factchecks.js`,
  `FactCheckBrowser.tsx`, `fact-checks/index.astro`, `[id].astro`).
- **Adresses** : la liste pointe vers `/fact-checks/{short_id}`. La page accepte l'id court ou l'UUID ; un UUID ou des
  majuscules redirigent (301) vers l'adresse courte, pour que les liens déjà partagés marchent.
- Faux Tower (`tools/tower-mock.js`) : `short_id`, recherche exacte par id court ou UUID, 422 si mal formé.
  `tools/pages.js` : la page introuvable de test devient `/fact-checks/ffffffff`.
- Docs : `api-tower.md` (état de la production, §3 identifiants, §3.5 discussion, §3.6 corrections, tableau §9),
  `fact-checks.md`.

## Vérifié

- `npm run build` sans erreur ; `node tools/pages.js` : liste, fact-check, posts, 404 rendus, page inchangée à l'œil.
- Redirections, contre le faux Tower **et la vraie API** : id court 200 ; UUID, UUID en majuscules, id court en
  majuscules → 301 vers `/fact-checks/fbaa8363` ; 7 caractères, `zzzzzzzz`, `ffffffff` → 404. Les liens de la liste
  sont en id court.

## À trancher par Jules

- **Discussion** des fact-checks : la lire sur la page d'un fact-check est possible dès maintenant (public) ; écrire
  demande la connexion sur le site. Quelques détails ne sont pas dans la doc (forme d'un message, curseur).
- **Corrections** : une page ou une mention sur le fact-check corrigé. Forme d'une entrée non documentée.
- `under_investigation` apparaît dans les résultats de recherche, sans description ; pas affiché tant que son sens
  n'est pas confirmé.
