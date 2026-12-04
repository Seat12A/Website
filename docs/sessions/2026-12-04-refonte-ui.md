# 04/12/2026 : refonte de l'interface (application avec barre latérale)

## Demande

Jules : style Linear, shadcn/ui à la lettre, barre latérale (sidebar-07) partout sauf l'accueil, paramètres en
sidebar-13, tous les textes en clés i18n (français/anglais, langue automatique), clair/sombre automatique, une seule
interface pour tout le monde (ce qu'on n'a pas le droit d'utiliser est invisible), toutes les fonctionnalités de Tower
y compris celles de l'équipe, vue des fact-checks en deux volets (liste à gauche, vérification à droite), et réparation
de l'animation de l'accueil sur téléphone (nuages coupés par des lignes droites).

En cours de route, Jules a refusé les longues colonnes qui défilent : une vue d'ensemble à l'arrivée, puis tout rangé
derrière des onglets. C'est maintenant une règle (`docs/refonte.md`, « Principe d'organisation » ; `docs/decisions.md`).

## Ce qui a été fait

- **Fondations** : `output: 'server'`, `src/middleware.ts` (langue, thème, état de la barre latérale par cookie),
  `src/i18n/` (messages par espace de noms, pluriels, formateurs Intl), `src/lib/theme.ts`, `src/lib/permissions.ts`,
  `src/lib/nav.ts`, `AppShell` (barre latérale, fil d'Ariane), session et session sécurisée (`ensureSecure()`),
  paramètres en boîte de dialogue avec lien profond `?parametres=<section>`. Icônes lucide (Material abandonné).
- **Fact-checks** (`/fact-checks`) : liste filtrable (chips, recherche, j/k), détail à en-tête fixe et onglets (Aperçu,
  Fiche détaillée, Sources, Post, Discussion, Historique, Instruction pour l'équipe, Informations quand la colonne de
  propriétés est masquée). Onglet dans l'adresse (`#discussion`, `#instruction/elements`).
- **Équipe** : file d'attente, brouillons (aperçu puis onglets), faits de référence, Instruction en liste de contrôle
  avec sous-onglets (Cadrage, Éléments, Notes, Verdict, Relecture, Validation).
- **Administration** : comptes (fiche avec aperçu et onglets), rôles (matrice par groupe), journal, usage, erreurs.
- **Sources** : registre, comptes suivis, badges.
- **Compte** : connexion, demande de vérification, paramètres (profil, apparence, langue, connexion, sécurité, sessions,
  quotas, activité).
- **Accueil** : nuages réparés sur téléphone (`sky.frag.glsl`), hauteur d'écran stable (`viewport.js`), textes en i18n.
- Faux Tower découpé en modules (`tools/mock/*.js`), `tools/pages.js` avec `STAFF`, `LANGUE`, `SOMBRE`.

## Non vérifié

- Sur un vrai téléphone : l'accueil (fluidité, nuages) et l'application. Les captures passent par SwiftShader.
- WebAuthn (clé de sécurité), bannissement avec clé, envoi réel de messages et réactions, intégration du post X.
- Captures en anglais : seulement à l'ouverture des pages, pas dans tous les onglets ni les dialogues.
- `tools/filtres.js` en mode équipe échoue (le faux Tower de l'équipe n'a pas le fact-check 8629aa51) ; une erreur
  503 apparaît dans la console en mode équipe, source non trouvée.
- Points d'API incertains : forme des badges, niveaux du registre, clés des tests d'orientation, statuts et
  `confidence_band` des brouillons, pas de GET pour les quotas d'un rôle, sens du déplacement d'un rôle.

## Questions pour Jules

- Rendre `/registre` public (Tower autorise `registry:read` aux visiteurs) ?
- Lucide remplace Material Symbols (règle du skill shadcn) : à confirmer.
