# Refonte UI/UX (décembre 2026) — cahier des charges commun

Demande de Jules (04/12/2026) : style **Linear**, **shadcn/ui à la lettre** (skill `.agents/skills/shadcn/SKILL.md` et
ses règles `rules/*.md`), barre latérale partout sauf l'accueil, **tous les textes en clés i18n**, clair/sombre
automatique, une seule interface pour tout le monde (ce qu'on n'a pas le droit d'utiliser est invisible), toutes les
fonctionnalités de Tower y compris celles de l'équipe. API : `docs/tower/api.md` (vue d'ensemble) et
`docs/tower/api-reference.md` (champs exacts, fait foi).

## Architecture (déjà en place, ne pas réinventer)

- Astro `output: 'server'`. `src/middleware.ts` met dans `Astro.locals` : `locale` (`fr`/`en`), `theme`, `sidebarOpen`.
- **Une page = une île React** dont la racine est `<AppShell>` (`src/components/app/AppShell.tsx`) : barre latérale
  (bloc sidebar-07, `src/components/app-sidebar.tsx`, entrées dans `src/lib/nav.ts`), en-tête avec fil d'Ariane
  (`breadcrumb=[{ key: 'nav.x', href }]` ou `{ label }` littéral), fournisseurs (langue, session, session sécurisée,
  paramètres, infobulles, toasts). Modèle complet à copier : `src/pages/corrections.astro` +
  `src/components/pages/corrections.tsx`. Le contenu est dans un composant enfant qui appelle `useI18n()`.
  `PageBody` (gouttières, largeur) et `PageHeader` (titre + une phrase + actions) sont exportés par AppShell.
  `fill` : la page occupe la hauteur exacte de l'écran et défile dans ses propres panneaux.
- **i18n** : `src/i18n/`. `const { t, f, locale } = useI18n()` ; `t('ns.cle', { var, count })` ; pluriels avec
  `{ "zero", "one", "other" }` ; `f.date / f.dateTime / f.relative / f.number` (jamais de date construite à la main).
  Messages : `src/i18n/messages/{fr,en}/<namespace>.json`, **un namespace par zone, chaque agent ne modifie que les
  siens**, toujours fr ET en. Partagés (lecture seule pour les agents) : `common`, `nav`, `values` (verdicts, statuts,
  types… via `valueLabel(t, locale, 'veracity', v)` de `src/lib/format.ts`), `errors` (codes `TWR-*` ; un code manquant
  → l'ajouter dans son propre namespace et l'afficher soi-même), `settings` (agent paramètres seulement).
  Côté serveur (`.astro`) : `createT(Astro.locals.locale)` pour `<title>` et la description.
- **Session** : `useSession()` (`src/components/app/session.tsx`) : `status`, `me`, `session`, `has(p)` (montrer),
  `can(p)` (activer), `needsSecure(p)`. Permissions critiques : `const { ensureSecure } = useSecureSession()` puis
  `if (!(await ensureSecure())) return` avant l'appel.
- **Appels à Tower depuis le navigateur** : `call(method, path, body?)` et `qs(params)` de `src/lib/tower-browser.ts`
  (cookies inclus). Erreurs : `errorMessage(e, t, locale, f)` de `src/lib/errors.ts`, affichée en `toast.error` ou
  `FieldError`/`Alert` au bon endroit. Lectures publiques rendues par le serveur : `src/lib/tower.js`.
- **Thème** : classe `.dark` sur `<html>` ; uniquement les tokens sémantiques (`bg-background`, `text-muted-foreground`,
  `bg-sidebar`…) ; couleurs de verdict : `data-veracity` + `text-(--v)`/`bg-(--v)` ou `<VerdictBadge>`/`<VerdictDot>`
  (`src/components/cases/verdict-badge.tsx`). Jamais de `dark:` manuel, jamais de couleur brute.
- **Icônes** : `lucide-react` (iconLibrary du projet), `data-icon="inline-start|inline-end"` dans les boutons, aucune
  classe de taille dans les composants. `src/components/icons.tsx` (Material) est **abandonné** : ne plus l'importer.
- **Faux Tower** pour vérifier : `tools/tower-mock.js` + un module par zone `tools/mock/<zone>.js` (voir l'en-tête
  du fichier). Données de test plausibles, jamais présentées comme réelles. Captures : `node tools/pages.js <adresses>`
  avec `STAFF=1` (toutes les permissions), `CONNECTE=1`, `SOMBRE=1`, `LANGUE=en`, `LARGEUR=390 HAUTEUR=844`,
  `PLEINE=0`, et **`PORT=<ton port>`** (chaque agent a le sien). Regarder les images.

## Règles shadcn (résumé, le skill fait foi)

Composants existants d'abord (`ls src/components/ui`, sinon `npx shadcn@latest add <x> --yes`, puis remplacer
`from "cn"` par `from "@/lib/utils"`). `className` pour la mise en page, pas pour restyler. `flex gap-*`, jamais
`space-y-*`. `size-*`. Formulaires : `FieldGroup` + `Field` + `FieldLabel` + `FieldDescription`/`FieldError`,
`data-invalid` + `aria-invalid`. 2 à 7 options : `ToggleGroup`. Items dans leur Group (`SelectGroup`,
`DropdownMenuGroup`, `CommandGroup`). Dialog/Sheet/Drawer toujours avec un Title. Card complète. Bouton occupé :
`<Spinner data-icon="inline-start" />` + `disabled`. Encadrés : `Alert`. Vide : `Empty`. Chargement : `Skeleton`.
Séparateur : `Separator`. Pastilles : `Badge`. Tableaux : `Table`. Confirmation d'une action irréversible :
`AlertDialog`. Toasts : `toast()` de `sonner`. Discussion : `Message`, `Bubble`, `MessageScroller`, `Marker`.

## Direction visuelle : Linear

- Chrome calme : neutres froids, **un seul bleu** (action principale, sélection, focus). Profondeur par paliers de
  surface et filets, pas d'ombres décoratives. Densité d'outil quotidien : lignes de 36 à 44 px, texte 14 px,
  libellés 13 px, légendes 12 px, titres de page 24 px (`text-2xl font-semibold tracking-tight`), titres de section
  15–16 px semibold. Poids 400/500/600 seulement. `tabular-nums` sur les nombres qui s'alignent ou changent.
- Espacements sur l'échelle de 4 px (classes Tailwind standard, jamais `p-[13px]`). Plus d'espace entre groupes
  qu'à l'intérieur (rapport 1:2 à 1:3) ; plus au-dessus d'un titre qu'en dessous. Un seul bord de départ par section.
  Gouttières : 16 px téléphone, 24 px tablette, 32 px ordinateur (`PageBody`). Texte ≤ 65ch.
- Listes et tableaux : en-tête collant, filets fins, actions en fin de ligne (souvent dans un `DropdownMenu`
  « … »), statut en `Badge`. Barres d'outils au-dessus des listes : recherche (`InputGroup`), filtres (`DropdownMenu`
  à cases ou `Popover` + `Command`), tri, compteur. Raccourcis clavier quand c'est utile (`Kbd`), comme Linear :
  `j/k` pour naviguer dans une liste, `/` pour chercher.
- Mobile : tout se réorganise (la barre latérale devient un tiroir, les listes à deux panneaux deviennent deux écrans,
  les tableaux larges défilent dans leur cadre ou deviennent des listes). Pas de défilement horizontal à 320 px.
  Cibles tactiles ≥ 44 px. `dvh`, jamais `vh`.
- Interdit : texte tout en majuscules, petites lignes au-dessus des titres, titres en deux couleurs, dégradés,
  lueurs, verre dépoli, italique pour l'emphase, emoji dans l'interface (sauf réactions de discussion), animations en
  boucle, `transition-all`, `hover:scale`, numérotation décorative (01/02), « → » ajouté aux libellés,
  méta-chaînes « A · B · C » (préférer des éléments séparés par l'espace ou un `Separator` vertical).

## Textes (skills ui-copy, `docs/textes.md`)

Français par défaut, anglais aussi. Phrases simples, voix active, casse de phrase. Un bouton commence par un verbe et
nomme le résultat (« Publier le verdict ») ; le toast reprend le verbe au passé (« Verdict publié »). Une erreur dit
ce qui s'est passé et quoi faire. Un état vide dit ce qui apparaîtra et propose l'action qui le remplit. Pas de point
final sur les libellés courts, pas de point d'exclamation, pas de mots creux (puissant, fluide, simple…).
Jamais « case » pour les visiteurs : « fact-check » ou « vérification » (dans les écrans de l'équipe aussi, sauf
nécessité). Jamais « association ». Ce que le texte dit du fonctionnement doit être vrai (vérifier dans `docs/tower`).

## Vérification avant de rendre la main

`npm run build` vert ; captures clair + sombre + 390 px + `LANGUE=en` des pages touchées, regardées ; aucune
erreur de console ; aucune chaîne visible en dur dans le JSX (tout passe par `t()`).

## Principe d'organisation (Jules, 04/12/2026, après la première version)

« Avoir plein d'informations juste en défilant c'est horrible, fais que tout soit classé sous quelque chose. Quand on
arrive, une vue d'ensemble ; après, si on le souhaite, on appuie sur Discussion et là la discussion. Pas tout en vrac. »

- Chaque écran de détail s'ouvre sur une **vue d'ensemble courte** (tient dans un écran d'ordinateur sans défiler) :
  ce qui compte, et des liens ou compteurs vers le reste.
- Tout le reste est **rangé derrière une navigation** (onglets, sous-onglets, sections d'une barre latérale) : un seul
  sujet affiché à la fois. Jamais une longue colonne qui empile les sujets.
- Chaque entrée de navigation porte un compteur ou un état utile (« Discussion 5 », « Éléments 3 · 1 à décider »).
- Les propriétés vont dans une colonne latérale quand la place le permet, sinon dans un onglet dédié, jamais en gros
  bloc au milieu du contenu.
- La navigation choisie est dans l'adresse (hash ou paramètre) : un lien partagé ouvre le même onglet.

## Le détail d'un fact-check (Jules, 05/12/2026, après la deuxième version)

« Les sous-sous-onglets, c'est compliqué à comprendre et pas intuitif. » Règles qui en découlent, valables pour tout
écran de détail :

- **Un seul rang d'onglets horizontaux.** Si un onglet a lui-même plusieurs sujets, ils deviennent une **liste
  verticale à gauche** (comme les paramètres), jamais un deuxième rang d'onglets ou de boutons. Sur un panneau étroit,
  cette liste devient un `Select`.
- **Pas de « Vue d'ensemble » en double** : la liste verticale porte l'état de chaque sujet (icône, une ligne d'état,
  « À vous » ou le nombre à décider). Elle est la vue d'ensemble.
- **On arrive sur ce qu'il y a à faire** : l'équipe ouvre un fact-check en cours sur Instruction, et l'instruction sur
  l'étape où la personne a une action (d'abord celles de la phase en cours : en relecture, la relecture). Ailleurs,
  un encadré « Prochaine étape pour vous » mène à cette action.
- **Une information à un seul endroit** : le verdict est dans la ligne sous l'affirmation, pas aussi dans la barre
  d'outils et la colonne. La colonne des propriétés est rangée en groupes (Affirmation, Dates, Équipe) ; les
  identifiants techniques sont dans le menu « … ».
- **Ce qu'on lit pour agir est à côté de l'action** : le verdict soumis s'affiche dans les étapes Relecture et
  Validation.
- Un état d'avertissement court (verdict périmé, remplacé) est une pastille dans la ligne du verdict ; son explication
  complète est dans l'Aperçu.

## Liste des fact-checks et discussion (Jules, 05/12/2026)

- **Les filtres s'écrivent dans la recherche**, comme sur Discord (`verdict:faux`, `statut:publié`) et deviennent
  des pastilles dans le champ ; des suggestions apparaissent quand le champ est vide ou qu'une clé est tapée. Pas de
  bouton de filtre, de rangée de pastilles ni de compte visible sous la recherche : un seul filet sous le champ.
- Pas de flèches précédent / suivant dans la barre d'un détail (le clavier j / k suffit).
- La zone de saisie d'un message : le texte, un bouton-icône « Préparé avec une IA » et un bouton d'envoi rond. La
  langue du message est celle de l'interface.
- Les propriétés d'une colonne : une icône et un libellé court par ligne, en groupes.
- `Separator` vertical à hauteur fixe : toujours `data-vertical:self-center` (sinon il se colle en haut).

