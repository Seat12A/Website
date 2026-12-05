# Les pages des fact-checks

Ajoutées le 25/11/2026. Elles lisent l'API publique de Tower (`api-tower.md`). Pour les visiteurs, jamais « case » :
« fact-check » dans les menus et les boutons, « vérification » dans les phrases.

## Les pages

| Adresse | Fichier | Contenu |
|---|---|---|
| `/fact-checks` | `src/pages/fact-checks/index.astro` | Recherche, filtres en chips (verdict, type, pays, date), ordre, lignes groupées par mois, colonne de répartition, pages |
| `/fact-checks/{short_id}` | `src/pages/fact-checks/[id].astro` | L'affirmation, le verdict, la note, ce qui manque, « En savoir plus », les sources, le post (chargé tout seul), les détails, l'historique |
| `/post/x/{id}` | `src/pages/post/[platform]/[id].astro` | « Ce post a-t-il été vérifié ? » : on y arrive en collant un lien X dans la recherche ; sans verdict en vigueur, l'état du post (en cours, ancienne vérification) et un lien pour demander une vérification |
| `/corrections` | `src/pages/corrections.astro` | Le journal public des corrections (lien dans l'en-tête de la liste) |
| `/demander` | `src/pages/demander.astro` + `components/account/RequestCheck.tsx` | Coller un lien X : état du post, puis demande de vérification (compte connecté) |
| `/connexion` | `src/pages/connexion.astro` + `components/account/SignIn.tsx` | Méthodes ouvertes dans Tower : clé d'accès, lien par e-mail, fournisseurs |
| `/compte` | `src/pages/compte.astro` + `components/account/Account.tsx` | Nom, limites du jour, méthodes de connexion (lier, ajouter une clé, retirer), sessions, déconnexion |

Les liens « Fact-checks » (menu), « Voir les fact-checks » (accueil, deux fois) y mènent ; « Demander » mène à
`/demander`. « Méthode » et « À propos » sont encore en `data-soon`. Sur les pages autres que l'accueil, l'en-tête a un
lien « Se connecter », remplacé par le nom de la personne (vers `/compte`) quand Tower la connaît.

## Comment c'est rendu

- **Rendu côté serveur** (adaptateur `@astrojs/vercel`, `export const prerender = false`) ; l'accueil et la 404 restent
  statiques. **Lectures publiques sur le serveur ; tout ce qui demande d'être connecté dans le navigateur.** Le cookie
  de session de Tower est posé sur l'hôte de l'API (`HttpOnly`) : le serveur du site ne le voit jamais. Le navigateur
  appelle donc Tower directement, avec les cookies (`src/lib/tower-browser.ts`, adresse lue dans
  `<meta name="tower-api">`), pour : savoir qui est connecté, se connecter, le compte, écrire et signaler dans une
  discussion, demander une vérification. Tower ne l'accepte que depuis `https://seat12a.org` (CORS et contrôle de
  l'`Origin`) : **sur une prévisualisation Vercel, ces fonctions échouent** (« ne répond pas depuis cette adresse »).
- **La liste** (`/fact-checks`) : premier rendu sur le serveur avec les filtres de l'adresse (`src/lib/factchecks.js`),
  puis la recherche et les filtres tournent dans le navigateur (îlot React `FactCheckBrowser.tsx`, `client:load`). Chaque
  changement appelle **`/api/fact-checks`** (`src/pages/api/fact-checks.ts`, même code serveur, même cache) et met à
  jour l'adresse (`replaceState`) : une liste filtrée se partage par lien et survit au rechargement. Sans JavaScript, la
  recherche reste un formulaire GET et les filtres de l'adresse s'appliquent.
- **Paramètres de l'adresse** : `q`, `veracity` (répétable), `claim_type`, `jurisdiction`, `date` (préréglage : `today`,
  `yesterday`, `thisWeek`, `last7`, `last30`, `thisMonth`) ou `since`/`until` (AAAA-MM-JJ, jours inclus ; converti en
  `until` exclu pour l'API), `sort`, `page`. L'ordre des paramètres = l'ordre des chips. Les préréglages sont calculés
  sur le serveur, en jours de Paris.
- La page d'un post n'envoie aucun React. Celle d'un fact-check n'en envoie que pour la discussion
  (`client:visible` : chargée quand on y arrive) ; le fil est rendu sur le serveur et se lit sans JavaScript.
- **Cache** : `Cache-Control: public, max-age=0, s-maxage=300, stale-while-revalidate=3600` (5 minutes au CDN de Vercel) ;
  60 s pour une 404 ; rien pour une erreur. Réglage dans `src/lib/tower.js`.
- **Erreurs** : case inconnu ou non publié → vraie 404 ; Tower ne répond pas → 503 avec un message simple (`Alert`).
  Les valeurs de filtres inconnues sont ignorées avant l'appel (pas de 422).
- **Adresse d'un fact-check** : l'id court du case (`short_id`, 8 caractères hexadécimaux, `/fact-checks/fbaa8363`),
  le même que dans les posts X et le bot. Un ancien lien avec l'UUID complet, ou en majuscules, est redirigé (301) vers
  l'adresse courte. Un id mal formé ou inconnu donne une 404.
- **Plus de repli** : l'ancien repli sur `/v1/cases` (pour une instance de Tower sans `search`, `stats`, `details`)
  a été retiré le 04/12/2026, la production servant ces routes depuis le 25/11/2026.
- **Le post** n'est jamais recopié (Tower ne donne ni son texte ni son auteur) : l'embed officiel de X **se charge
  tout seul** (Jules, 25/11/2026 ; avant, seulement au clic). `widgets.js` vient de X et peut déposer des cookies :
  c'est écrit sous le post. **Point juridique à vérifier** : en France, des cookies tiers déposés sans consentement
  posent problème (CNIL). Si X bloque ou ne répond pas, un lien « Ouvrir sur X » reste.

## Les filtres en chips

Repris du système de filtres du dashboard Moddy (guide fourni par Jules le 25/11/2026). Modèle dans
`src/components/fc/filters.ts` (sans JSX), interface dans `FilterBar.tsx`, orchestration dans `FactCheckBrowser.tsx`.

- Barre d'outils : recherche (`InputGroup`, débouncée à 350 ms, `/` pour y aller), « Ordre » (menu), « Filtrer » (menu
  des filtres pas encore utilisés ; bleu avec le nombre de filtres dès qu'un filtre a une valeur), « Actualiser »
  (l'icône tourne pendant un chargement, la liste reste affichée). La colonne de répartition ajoute aussi des chips.
- Filtres : **Verdict** (plusieurs, cases à cocher avec les comptes de `stats`), **Type**, **Pays** (un choix, la liste
  vient de `stats`), **Date** (préréglages ou plage personnalisée).
- Règles : ajouter un filtre ouvre son éditeur ; un éditeur fermé sans valeur supprime son chip ; un choix unique
  ferme l'éditeur (pas les verdicts ni la plage) ; chaque filtre une seule fois ; ordre d'ajout conservé ; « Retirer
  le filtre » en bas de chaque éditeur ; « Tout effacer » à côté du compte.
- **Piège** : le clic qui choisit un filtre dans le menu est vu par le nouveau Popover comme un clic extérieur. Ouverture
  retardée de 160 ms, fermetures ignorées pendant 250 ms après une ouverture, `DropdownMenu modal={false}`.
- Couleur des chips actifs : jetons `--filter*` dans `global.css` (teinte du bleu du thème, mélangée **en OKLab** :
  en OKLCH, le mélange avec le blanc tirait vers le rose).
- Un lien X collé n'est pas une recherche : un message propose Entrée, qui ouvre `/post/x/{id}`.

## Design

> **Mise à jour du 05/12/2026** : la description qui suit date d'avant la refonte en application. Le détail actuel
> d'un fact-check (un rang d'onglets Aperçu / Instruction / Fiche détaillée / Post / Discussion / Historique, la liste
> d'étapes verticale de l'instruction, la colonne des propriétés en groupes) est décrit dans `docs/refonte.md`,
> « Le détail d'un fact-check ». Code : `src/components/cases/case-detail.tsx` et `src/components/cases/staff/`.

Historique (25/11/2026) : une version « tableau des arrivées » ; puis une version shadcn jugée « catastrophique » ; puis
Maia + thème bleu avec en-tête et pied de page de l'accueil ; enfin la version actuelle, demandée par Jules : **sans
pied de page, en pleine largeur, embed X automatique, sans cartes à contour, icônes Material, sans icônes pixel, un
mélange de Bluesky, Twitter et Linear, plus fonctionnel, sans ce qui fait IA**.

- **En-tête = celui de l'accueil, adapté** (`Nav.astro` avec `solid page`, `src/styles/chrome.css`) : aussi large que le
  contenu, posé sur ses marges, un peu plus bas et plus serré, les liens à côté du logo. Une bande de la couleur de la
  page est fixée derrière lui (`layouts/Page.astro`) ; `--top` (72 px, `global.css`) est la hauteur sous cette bande :
  la barre d'outils, la barre du haut d'un fact-check et la colonne de droite s'y collent. **Pas de pied de page.**
- **Pleine largeur**, avec une petite marge de chaque côté (12 à 32 px, `layouts/Page.astro` : rien ne colle au bord,
  demandé par Jules) : la liste ou le texte à gauche, une colonne de 19 à 28 rem à droite, séparées par un filet
  vertical (comme les colonnes de Twitter). Le texte remplit sa colonne (pas de largeur maximale : refusé).
- **Liste** (Linear) : barre de titre avec le compte, alignée sur la barre « Répartition » de droite, barre d'outils collante (recherche sur fond gris sans contour avec
  le raccourci `/`, ordre, filtrer, actualiser), lignes séparées par des filets, survol gris, groupes par mois avec leur
  compte quand on trie par date. À droite, la **répartition** par verdict, type et pays (comptes de `stats`, chaque
  ligne filtre ; les comptes d'une facette ignorent son propre filtre, d'où trois appels à `stats`).
- **Fact-check** : barre du haut (retour, fil d'Ariane, « Copier le lien », « Notre publication sur X »), puis
  « Affirmation vérifiée » et l'affirmation (plus petite au-delà de 110 caractères), puis un **bandeau** Verdict /
  Contexte / Vérifié le / Publié le dans un encadré teinté sans contour, puis des sections séparées par des filets : « Ce qu'il faut savoir », « Ce qui manque au post », « En savoir plus », « Sources », toutes avec le même titre
  (16 px, gras) et un texte de couleur normale (« En savoir plus » mis en avant, Jules). La colonne de droite commence
  par une barre de même hauteur que celle de gauche (`PanelHeader.astro`), ne défile pas à part, et le filet vertical
  descend jusqu'en bas de la fenêtre. La page d'un post suit la même structure. À droite : le post, les
  détails (libellé / valeur, comme les propriétés de Linear), l'historique en frise.
- **shadcn/ui** : style `radix-maia`, thème `blue` sur la base `mist`, Geist (vérifié : c'est bien Geist qui s'affiche).
  Preset appliqué avec le CLI (`npx shadcn@4.23.0 apply b1ZQ7FetM` ; la base `gray` est refusée). Ajouter un
  composant : `npx shadcn@4.23.0 add <nom> < /dev/null` (sans entrée, le CLI peut attendre une réponse), puis
  **remplacer `from "cn"` par `from "@/lib/utils"`** et `npm uninstall cn` (le CLI les ajoute à chaque fois).
  `shadcn` est en devDependency (`global.css` importe `shadcn/tailwind.css`).
- **Icônes : Google Material Symbols** (Rounded, 400), depuis npm (`@material-symbols/svg-400`), jamais d'un CDN.
  `src/components/icons.tsx` n'importe que les icônes utilisées (`?raw`) et en fait des composants ; les composants
  shadcn (checkbox, menu, pagination) les utilisent aussi. Ajouter une icône : l'importer là. **Plus d'icônes pixel.**
- **Verdicts** (`VerdictBadge`) : pastille teintée + icône Material de forme différente pour chacun (coche pleine,
  coche ronde, point d'exclamation, croix, point d'interrogation) + libellé, jamais la couleur seule. Teintes hors du
  couple rouge/bleu politique. **À valider par Jules.**
- **Dans un `.astro`, un composant React prend `className`, pas `class`.** Un composant à `asChild` doit recevoir un
  vrai élément : l'écrire en `.tsx`, car Astro enveloppe ses enfants dans un `astro-slot`.
- Tower coupe `title` à 200 caractères : la liste ajoute « … » (`title()` dans `labels.js`).
- L'affirmation toujours entre guillemets ; espace insécable avant les deux-points ; dates à l'heure de Paris.

## Vérifier

```bash
node tools/pages.js                                    # pages principales, données de test, 1280×800
LARGEUR=390 HAUTEUR=844 node tools/pages.js            # téléphone
node tools/pages.js "/fact-checks?q=prix&veracity=mostly_true"
SOMBRE=1 node tools/pages.js                          # ordinateur en mode sombre
REEL=1 node tools/pages.js /fact-checks                # la vraie API
node tools/filtres.js                                  # clique dans les filtres en chips, captures et erreurs
REEL=1 ATTENTE=7000 node tools/pages.js /fact-checks/… # laisser le temps à l'embed X de s'afficher
CONNECTE=1 node tools/pages.js /compte                 # connecté (faux cookie de session, faux Tower seulement)
node tools/participation.js                            # publie, répond, signale, demande, se déconnecte
```

`tools/pages.js` lance `astro dev` et, sauf avec `REEL=1`, un faux Tower local (`tools/tower-mock.js`). Ses
fact-checks sont **inventés pour la mise en page** (les exemples de la doc de l'API) et ne sont jamais servis aux
visiteurs. Pas besoin de `npm run build` avant.

## La discussion

`src/components/fc/Discussion.tsx`, en bas de la colonne de gauche d'un fact-check (`#discussion`), sur l'API
simplifiée de Tower (2026-12-04). Composants shadcn/ui officiels : **`Message` et `Bubble`** pour chaque message
(avatar à initiales, nom, « Vous », date ; bulle grise ; bulle à contour pour un message masqué), **`Popover`** pour la
palette de réactions, **`Dialog`** pour les motifs de modération, **`Select`** pour la langue, **`Field`**,
**`Checkbox`** (« préparé avec une IA »), **`Spinner`** pendant l'envoi.

- **Texte** : `src/components/fc/MessageBody.tsx` rend le Markdown (`react-markdown` + `remark-gfm`, sans HTML brut,
  liens externes http(s) seulement en `nofollow ugc`, pas d'images, titres ramenés à du gras). Les mentions
  `<@id>` deviennent une pastille au nom de la personne, `<#id>` un lien vers le fact-check, seulement si Tower les a
  gardées (`mentions`, `case_mentions`).
- **Saisie** : `@` propose les participants du fil et insère `<@id>` ; `#` cherche les vérifications
  (`/v1/cases/search`) et insère `<#id>`. Flèches, Entrée ou Tab, Échap.
- **Réactions** : pastilles cliquables (ajout ou retrait), celle de la personne en surbrillance ; « Réagir » ouvre la
  palette. Elles ne changent pas l'ordre du fil.
- **Modération** (`discussions:moderate`) : Masquer (motif public obligatoire) et Rétablir sur chaque message ;
  Fermer ou Rouvrir la discussion (motif facultatif). Discussion fermée : encadré pour tous, saisie masquée sauf pour
  la modération.

Un visiteur voit « Se connecter pour participer ». Une réponse à une réponse s'attache au message de départ (règle de
Tower). Les erreurs de Tower sont traduites dans `labels.js` (`ERRORS`). Doublure : `tools/tower-mock.js`
(`MOCK_MODERATOR=1` donne `discussions:moderate`) ; parcours complet : `node tools/participation.js`.

## Pas encore fait

- Badges (légende, vérifier un compte, demander un badge, signaler un badge erroné) : l'API est prête (§ 5).
- La connexion par clé d'accès n'a pas pu être testée en vrai (pas de clé dans le navigateur de test) : à essayer par
  Jules sur seat12a.org avec une clé déjà enregistrée.
- Derniers fact-checks et chiffres sur l'accueil, page de statistiques (`/stats`).
- Le formulaire « Un doute ? Posez la question » de l'accueil ne fait toujours rien : il est prévu pour le chatbot. On
  pourrait l'envoyer vers `/fact-checks?q=…` (un lien collé y mène au verdict du post), mais alors son texte (« On
  cherche les sources, et on vous dit aussi quand on ne sait pas ») ne serait plus vrai. À décider.
- Image Open Graph des fact-checks.
