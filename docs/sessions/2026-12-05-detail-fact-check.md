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

## Vérifications

- `npm run build` vert ; `tsc` sans erreur sur les fichiers touchés.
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
