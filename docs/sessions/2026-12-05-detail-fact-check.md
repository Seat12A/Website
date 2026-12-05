# 05/12/2026 : détail d'un fact-check plus simple (UX/UI)

## Demande

Jules : la partie fact-checks est « beaucoup trop compliquée », trop d'informations au même endroit ; les
« sous-sous-onglets » de l'instruction (une rangée de boutons sous la rangée d'onglets) ne sont pas intuitifs. Tout
doit rester rangé, mais mieux. Composants shadcn/ui, composants maison seulement pour ce qui n'existe pas.

## Ce qui a été fait

- **Un seul rang d'onglets** : Aperçu, Instruction (équipe), Fiche détaillée, Post, Discussion, Historique (et
  Informations quand la colonne ne tient pas). L'onglet Sources est fondu dans l'Aperçu (sous la note : c'est le même
  sujet) ; les vieux liens `#sources` ouvrent l'Aperçu.
- **Instruction** (`staff/instruction-tab.tsx`, `staff/instruction-steps.tsx`, qui remplace `instruction-overview.tsx`) :
  liste d'étapes verticale à gauche, faite avec `Item` (shadcn n'a pas de « stepper », vérifié avec
  `shadcn search`) : icône d'état, nom, une ligne d'état, pastille « À vous » ou nombre à décider. Plus de sous-onglet
  « Vue d'ensemble » : la liste en tient lieu. Panneau étroit : un `Select`. L'onglet s'ouvre sur l'étape où la
  personne a une action, en donnant la priorité à la phase en cours (en relecture : Relecture, pas une décision
  restée en attente dans Éléments). Sur une autre étape, un `Alert` « Prochaine étape pour vous » mène à l'action.
  Adresse : `#instruction/<étape>` ; sans étape, la prochaine action.
- **Arrivée** : sans onglet dans l'adresse (`auto`), l'équipe ouvre un fact-check en cours (demandé, en instruction,
  en relecture) sur Instruction, sinon l'Aperçu. Un clic sur Aperçu écrit `#overview`.
- **En-tête allégé** : le verdict n'est plus répété dans la barre d'outils (qui montre le statut à l'équipe) ni dans
  la colonne. L'avertissement « périmé / remplacé » devient une pastille avec infobulle dans la ligne du verdict ;
  l'explication complète est en haut de l'Aperçu.
- **Colonne des propriétés** en groupes Affirmation / Dates / Équipe. Retirés : verdict et contexte (déjà sous
  l'affirmation), version, état interne du verdict, fil Discord (copiable dans le menu « … »). La colonne se retire
  sur l'onglet Instruction pour laisser la place à la liste d'étapes.
- **Relecture et Validation** affichent le verdict soumis (encadré teinté) : on lit ce qu'on relit sans changer
  d'étape. Les boutons principaux d'une étape (Écrire le cadrage, Relire le verdict) sont en bleu.
- **Historique** : l'équipe voit son journal (avec auteurs et motifs) et plus aussi la frise publique en double.
- Éléments à charge / à décharge : deux colonnes selon la largeur du contenu (requête de conteneur), plus selon
  l'écran.
- Sur téléphone, « Moi aussi » devient une icône dans la barre d'outils (il débordait).
- Docs : `docs/refonte.md` (« Le détail d'un fact-check »), `docs/decisions.md`, renvoi dans `docs/fact-checks.md`.

## Suite de la session (retours de Jules)

- **Recherche à la Discord** (proposée par Jules, « c'est trop chargé, trop de séparateurs ») : l'en-tête de la liste
  empilait quatre bandes à filet (recherche + bouton filtre avec un « 2 », statut, pastilles, compte + « Effacer »).
  Il ne reste qu'un champ (`src/components/cases/search-filters.tsx`) : on tape `verdict:faux`, `type:statistique`,
  `contexte:utile`, `statut:publié` (équipe), `tri:anciens` ; une valeur reconnue devient une pastille dans le champ
  (Espace, Entrée ou clic sur une suggestion), Retour arrière dans le champ vide retire la dernière. Champ vide ou clé
  en cours : une liste suggère les clés puis leurs valeurs (cmdk dans un `Popover`). Clés en français et en anglais,
  valeurs par libellé (accents facultatifs, ou un mot unique du libellé : `statut:instruction`) ou nom d'API.
  Entrée lance la recherche tant qu'aucune suggestion n'est choisie aux flèches. Le menu de filtres, la rangée de
  statut, la rangée de pastilles et le compte visible ont disparu (compte lu par les lecteurs d'écran seulement).
  L'équipe voit toujours la pastille `statut: Publié` (le statut par défaut), qu'elle peut retirer (tous les statuts).
- **Barre d'outils du détail** : flèches précédent / suivant retirées (j / k restent) et le trait vertical qui
  « dépassait » : le `Separator` vertical de shadcn s'étire (`self-stretch`) et, avec une hauteur fixe, se collait en
  haut. Corrigé aussi dans l'en-tête général (`AppShell`) avec `data-vertical:self-center`.
- **Zone de saisie de la discussion** simplifiée : plus de menu de langue (le message part dans la langue de
  l'interface), « Préparé avec une IA » devient un bouton-icône à bascule (`Toggle`, infobulle), envoi par un bouton
  rond (infobulle avec ⌘↵), le compteur n'apparaît qu'à 500 caractères de la limite, l'aide @ / # est dans le texte
  d'exemple du champ.
- **Colonne des propriétés** redessinée : une icône lucide et un libellé court par ligne (« Type », « Posts » avec
  une infobulle), valeurs sur deux lignes au plus, groupes espacés sans filets.

## Vérifications

- `npm run build` vert ; `tsc` sans erreur sur les fichiers touchés.
- `tools/filtres.js` adapté à la recherche à la Discord : passe en visiteur (suggestions, clic, `verdict:trompeur` +
  Espace, Entrée, Retour arrière), aucune erreur. En mode équipe il échoue comme avant cette session (faux Tower).
  Parcours jetable de la recherche : « tri » + Entrée cherche « tri », flèches, valeur partielle, saisie complète,
  bouton d'effacement.
- Captures (faux Tower) regardées : équipe en instruction, en relecture, publié ; visiteur aperçu, historique,
  verdict périmé ; sombre + anglais ; 1100 px (liste d'étapes en `Select`) ; 390 px.
- Parcours cliqué (script jetable) : changement d'étape et adresse, lien profond `#instruction/notes`, bouton de
  l'encadré, `j`/`k` vers le fact-check suivant, clic sur Aperçu. Aucune erreur de console.

## Non vérifié / points ouverts

- `tools/participation.js` : la partie discussion échoue, **déjà avant cette session** (elle cherche `#discussion` et
  `#nav-account`, de l'ancienne page). À réécrire pour l'onglet Discussion de l'application.
- Pas testé contre le vrai Tower ni sur un vrai téléphone.
- « À vous » apparaît aussi pour une contribution possible (proposer un élément ou une note) : à confirmer avec Jules
  si c'est utile ou trop insistant pour les contributeurs.
