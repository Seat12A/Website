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

## Deuxième partie : toutes les nouvelles fonctionnalités publiques

Demande de Jules : « Il faut intégrer toutes les nouvelles fonctionnalités aussi », puis, en cours de route :
« utilise des composants de shadcn/ui, notamment pour la discussion », « pas les boutons filtres comme ceci » (capture
des chips de la liste) et « utilise le composant message de shadcn/ui ».

Contrats lus dans le code de Tower (`seat12a/tower`, cloné en lecture) pour ne rien deviner : forme d'un message,
connexion par clé d'accès, corrections, état d'un post, demande.

### Fait

- **Architecture** : le cookie de session de Tower est sur l'hôte de l'API, donc tout ce qui demande d'être connecté
  part du navigateur (`src/lib/tower-browser.ts`, `credentials: 'include'`, adresse dans `<meta name="tower-api">`).
  Vérifié : Tower autorise `https://seat12a.org` avec les cookies. Les lectures publiques restent sur le serveur.
- **En-tête** : « Demander » mène à `/demander` ; « Se connecter » devient le nom de la personne (pages autres que
  l'accueil).
- **Discussion** sur chaque fact-check : lecture serveur, onglets par type, `Message` / `Bubble`, réponses de
  l'équipe, messages masqués, publier (type, langue, source, « préparé avec une IA »), répondre, signaler (`Dialog`).
- **`/connexion`** (méthodes lues dans Tower), **`/compte`** (limites, méthodes, clé d'accès, sessions, déconnexion),
  **`/demander`** (état du post puis demande), **`/corrections`** (journal), mention « Correction » sur un fact-check
  corrigé, état du post (« en cours », ancienne vérification) sur la page d'un post.
- shadcn/ui ajoutés : `message`, `bubble`, `tabs`, `select`, `dialog`, `radio-group`, `avatar`, `spinner`,
  `toggle-group` et `toggle` (essayés pour les filtres, inutilisés depuis les onglets : à retirer). `cn` corrigé, lucide remplacé par Material Symbols, textes traduits.
- Faux Tower : CORS avec cookies, session simulée, discussion, corrections, statut, demandes (données de test).
  `tools/pages.js` : `CONNECTE=1`, défilement avant capture (pour les îlots `client:visible`). Nouvel outil
  `tools/participation.js`.

### Vérifié

- Build et types sans erreur. Captures en clair, en sombre et au téléphone : fact-check avec discussion (visiteur et
  connecté), connexion, compte, demander, corrections, posts. Accueil aux points 0 et 1 sans erreur.
- `tools/participation.js` : publier, répondre, signaler, filtrer, demander, compte, déconnexion, aucune erreur console.
- **Pas vérifié** : la connexion par clé d'accès réelle (pas de clé dans le navigateur de test), et tout ce qui demande
  d'être connecté contre la vraie API (il faut un compte et le domaine seat12a.org).

### À savoir / à trancher par Jules

- **En production, seule la clé d'accès est ouverte**, et ajouter une clé demande d'être connecté : sur le site, seule
  une personne qui a déjà une clé peut se connecter. Pour ouvrir aux visiteurs, configurer l'e-mail (SMTP) ou un
  fournisseur (Discord, X…) dans Tower : le site les affichera tout seul.
- Sur les prévisualisations Vercel, connexion et écriture échouent (origine refusée par Tower) : normal.
- `/demander` occupe le lien « Demander » du menu en attendant le chatbot.
- Les filtres de la discussion sont des onglets : j'ai compris « pas les chips de la liste ». À corriger si c'était
  l'inverse.
- Outils de l'équipe non intégrés (relecture, modération, rôles, registre, badges, session sécurisée) : ils ne
  relèvent pas du site public.
