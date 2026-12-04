/*
 * French labels for the values of the Tower API (docs/api-tower.md §2), and small formatting helpers.
 * Visitors never see the word "case": it is a "fact-check" or a "vérification" (docs/decisions.md).
 */

/* Verdicts. Each one is shown with a colour, an icon and its label, never the colour alone (VerdictBadge.tsx). The
   colours (global.css, --v-*) avoid the political red/blue pair: teal, sage, amber, coral, grey. */
export const VERACITY = {
  true: { label: 'Vrai' },
  mostly_true: { label: 'Plutôt vrai' },
  misleading: { label: 'Trompeur' },
  false: { label: 'Faux' },
  unverifiable: { label: 'Non vérifiable' },
};
export const VERACITY_ORDER = ['false', 'misleading', 'mostly_true', 'true', 'unverifiable'];

export const CONTEXT_NEED = {
  none: null,
  useful: 'Contexte utile',
  necessary: 'Contexte nécessaire',
};

export const CONTEXT_TYPES = {
  outdated: 'Information dépassée',
  recycled_media: 'Image ou vidéo ancienne réutilisée',
  manipulated_media: 'Média manipulé',
  cherry_picking: 'Sélection partielle des faits',
  missing_baseline: 'Point de comparaison manquant',
  quote_integrity: 'Citation tronquée ou déformée',
  misrepresented_source: 'Source mal représentée',
  causation: 'Corrélation présentée comme une cause',
  definition: 'Problème de définition',
  scope: 'Portée exagérée',
  procedure: 'Procédure mal décrite',
  scientific_uncertainty: 'Incertitude scientifique',
  satire: 'Satire',
  missing_event_context: "Contexte de l'événement manquant",
  developing: "Situation en cours d'évolution",
};

export const CLAIM_TYPES = {
  statistic: 'Statistique',
  historical_fact: 'Fait',
  quote: 'Citation ou déclaration attribuée',
  legal_text: 'Texte de loi',
  ongoing_situation: 'Situation en cours',
  procedure: 'Procédure',
  record: 'Bilan',
  conduct: "Conduite d'une personne ou d'une organisation",
  accusation: 'Accusation',
  prediction: 'Prédiction',
  opinion: 'Opinion',
  causal: 'Lien de cause à effet',
  other: 'Autre',
};

export const PLATFORMS = {
  x: 'X', bluesky: 'Bluesky', threads: 'Threads', mastodon: 'Mastodon', youtube: 'YouTube', tiktok: 'TikTok',
  telegram: 'Telegram', web: 'Web',
};

/* Timeline of a case, as a flight: received, under review, validated, published. */
export const STATUSES = {
  received: 'Reçu',
  in_review: 'En examen',
  validated: 'Validé',
  published: 'Publié',
};

/* Jurisdictions: ISO 3166 codes, plus EU and INT. Intl gives the French name of any country code. */
const regionNames = new Intl.DisplayNames(['fr'], { type: 'region' });
export function jurisdiction(code) {
  if (!code) return '';
  const c = code.toUpperCase();
  if (c === 'EU') return 'Union européenne';
  if (c === 'INT') return 'International';
  try { return regionNames.of(c) ?? c; } catch { return c; }
}

const languageNames = new Intl.DisplayNames(['fr'], { type: 'language' });
export function language(code) {
  if (!code) return '';
  try { return languageNames.of(code) ?? code; } catch { return code; }
}

/* Dates are shown in Paris time, in French. */
const TZ = 'Europe/Paris';
const dayFmt = new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric' });
const shortFmt = new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' });
const boardFmt = new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, day: '2-digit', month: '2-digit' });
const timeFmt = new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
const parse = (iso) => (iso ? new Date(iso) : null);
const valid = (d) => d && !Number.isNaN(d.getTime());

/* French writes the first day of a month "1er" */
const first = (s) => s.replace(/^1 /, '1er ');
export const longDate = (iso) => { const d = parse(iso); return valid(d) ? first(dayFmt.format(d)) : ''; };
export const shortDate = (iso) => { const d = parse(iso); return valid(d) ? shortFmt.format(d) : ''; };
export const boardDate = (iso) => { const d = parse(iso); return valid(d) ? boardFmt.format(d) : ''; };
export const clock = (iso) => { const d = parse(iso); return valid(d) ? timeFmt.format(d) : ''; };

/* A period of a claim (dates only, "AAAA-MM-JJ"). */
export function period(start, end) {
  const f = (s) => (s ? first(dayFmt.format(new Date(`${s}T12:00:00Z`))) : '');
  if (start && end && start !== end) return `du ${f(start)} au ${f(end)}`;
  return f(start || end);
}

/* "3 vérifications", "1 vérification", "aucune vérification". */
export function plural(n, one, many, none) {
  if (!n) return none ?? `0 ${many}`;
  return `${n.toLocaleString('fr-FR')} ${n === 1 ? one : many}`;
}

/* The id of a post in an X link (x.com or twitter.com, with or without www. or mobile.). Always a string: post ids do
   not fit in a JavaScript number. */
export function xPostId(link) {
  const m = String(link ?? '').trim().match(
    /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/(?:[A-Za-z0-9_]{1,15}|i(?:\/web)?)\/status\/(\d{1,20})/,
  );
  return m ? m[1] : null;
}

/* A source link shown as its site and a short path: "insee.fr/fr/statistiques/…". */
export function sourceLabel(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    const path = decodeURIComponent(u.pathname).replace(/\/$/, '');
    return { host, path: path.length > 42 ? `${path.slice(0, 40)}…` : path };
  } catch {
    return { host: url, path: '' };
  }
}

/* A claim between French quotation marks, with non-breaking spaces so that a mark never ends up alone on a line. */
export const quote = (text) => `«\u00A0${String(text).trim()}\u00A0»`;

/* Tower cuts `title` at 200 characters (the full claim is in the details): mark the cut with an ellipsis. */
export const title = (text) => { const t = String(text ?? '').trim(); return [...t].length >= 200 ? `${t.replace(/[\s,;:.]*$/, '')}…` : t; };

/* Only http(s) links are rendered as links. */
export const safeUrl = (url) => (/^https?:\/\//i.test(String(url ?? '')) ? url : null);

/* ---------- Discussions, corrections, accounts (docs/api-tower.md §3.5 to §3.8) ---------- */

/* Kinds of a discussion message, in the order the composer offers them. `answer`: the team must answer it. */
export const MESSAGE_KINDS = {
  question: { label: 'Question', hint: 'Une question sur la vérification ou sur ses sources.' },
  refutes: { label: 'Élément contre', hint: 'Une source qui contredit l’affirmation du post.' },
  supports: { label: 'Élément pour', hint: 'Une source qui va dans le sens de l’affirmation du post.' },
  method_objection: { label: 'Objection de méthode', hint: 'Un problème dans la façon de vérifier. L’équipe doit y répondre.', answer: true },
  correction_request: { label: 'Demande de correction', hint: 'Une erreur dans la vérification. L’équipe doit y répondre.', answer: true },
  comment: { label: 'Commentaire', hint: 'Une remarque.' },
};

export const RESPONSES = {
  pending: 'En attente d’une réponse de l’équipe',
  accepted: 'Acceptée par l’équipe',
  rejected: 'Refusée par l’équipe',
};

export const REPORT_REASONS = {
  attack: 'Attaque contre une personne',
  off_topic: 'Hors sujet',
  spam: 'Spam ou publicité',
  camp_call: 'Appel à venir en nombre',
  other: 'Autre raison',
};

export const CORRECTION_KINDS = {
  clarification: 'Précision',
  substantive: 'Correction de fond',
  verdict_change: 'Changement de verdict',
};

/* Daily quotas a person can see on their account page (GET /v1/me/quotas). */
export const QUOTAS = {
  'cases.create': 'Demandes de vérification',
  'discussions.post': 'Messages dans les discussions',
  'contributions.submit': 'Éléments de preuve proposés',
  'factcheck.ai_request': 'Enquêtes automatiques demandées',
  'mcp.calls': 'Appels depuis un assistant (MCP)',
  'citations.check': 'Vérifications de citations',
};

/* Sign-in methods (GET /v1/auth/providers, GET /v1/auth/methods). */
export const SIGNIN_METHODS = {
  passkey: 'Clé d’accès',
  email: 'E-mail',
  x: 'X',
  discord: 'Discord',
  google: 'Google',
  github: 'GitHub',
  apple: 'Apple',
};

/* What the visitor reads when Tower refuses something, by stable code. Unknown codes fall back to a generic sentence. */
export const ERRORS = {
  'TWR-AUTH-005': 'Votre compte n’a pas le droit de faire cela.',
  'TWR-AUTH-007': 'Vous n’êtes plus connecté. Reconnectez-vous.',
  'TWR-AUTH-008': 'Cette méthode de connexion n’est pas disponible.',
  'TWR-AUTH-009': 'La connexion avec ce service a échoué. Réessayez.',
  'TWR-AUTH-010': 'Ce lien ou cette demande a expiré, ou a déjà servi. Recommencez.',
  'TWR-AUTH-011': 'Cette clé d’accès n’est pas reconnue.',
  'TWR-AUTH-012': 'Trop d’essais. Réessayez plus tard.',
  'TWR-AUTH-013': 'Cette identité est déjà liée à un autre compte. Connectez-vous avec elle.',
  'TWR-AUTH-014': 'C’est votre dernière méthode de connexion : elle ne peut pas être retirée.',
  'TWR-AUTH-015': 'Pour cela, il faut vous être connecté il y a moins de dix minutes. Reconnectez-vous, puis recommencez.',
  'TWR-AUTH-016': 'Cette page n’est pas autorisée à agir sur votre compte.',
  'TWR-AUTH-017': 'Les adresses e-mail jetables ne sont pas acceptées.',
  'TWR-AUTH-018': 'Trop de comptes ont été créés depuis ce réseau aujourd’hui. Réessayez demain.',
  'TWR-ACC-007': 'Ce compte est banni.',
  'TWR-DSC-001': 'Le message n’est pas valide : vérifiez sa longueur et le lien de la source.',
  'TWR-DSC-002': 'Ce message n’existe plus.',
  'TWR-DSC-003': 'La discussion est fermée pour le moment. Les demandes de correction restent possibles.',
  'TWR-DSC-004': 'La discussion est en mode lent : attendez un peu avant d’écrire à nouveau.',
  'TWR-DSC-005': 'On ne peut pas répondre à ce message.',
  'TWR-DSC-007': 'Vous ne pouvez pas signaler votre propre message.',
  'TWR-DSC-009': 'Vous avez déjà signalé ce message.',
  'TWR-DSC-012': 'Connectez-vous pour écrire dans la discussion.',
  'TWR-DOS-001': 'Cette vérification n’existe pas ou n’est pas publiée.',
  'TWR-QTA-001': 'Vous avez atteint votre limite du jour pour cette action. Elle se renouvelle chaque jour.',
  'TWR-GEN-004': 'Trop de demandes d’un coup. Réessayez dans un instant.',
};
export const errorText = (code) => ERRORS[code] ?? 'Ça n’a pas marché. Réessayez dans quelques minutes.';
