/*
 * Tower's permission catalog (docs/tower/auth.md § Permissions). The interface is the same for everyone: a page or an
 * action a person may not use is simply not shown. Tower checks every call anyway; hiding is for clarity, not security.
 *
 * Critical permissions stay dormant outside a secure session (docs/tower/auth.md § Session sécurisée): the page that
 * needs one is still listed (from `effective_permissions`) and asks to open a secure session before acting.
 */
export const PERMISSIONS = [
  'cases:read_public', 'cases:read', 'cases:create', 'cases:contribute', 'cases:review', 'cases:respond', 'cases:decide',
  'cases:publish', 'queue:manage', 'factcheck:ai_request', 'claim_groups:manage', 'reference_facts:write',
  'reference_facts:validate',
  'discussions:read', 'discussions:post', 'discussions:moderate',
  'users:read', 'users:restrict', 'users:manage', 'users:ban', 'roles:manage', 'permissions:manage_others',
  'permissions:manage_self', 'hierarchy:bypass',
  'registry:read', 'registry:write', 'watchlist:read', 'watchlist:write', 'badges:read_public', 'badges:submit',
  'badges:read', 'badges:manage',
  'usage:read', 'quotas:manage', 'errors:read', 'errors:manage', 'audit:read', 'ops:execute',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/* Permission groups, in this order, for the role editor and the personal permissions screen. */
export const PERMISSION_GROUPS: { key: string; permissions: Permission[] }[] = [
  { key: 'cases', permissions: ['cases:read_public', 'cases:read', 'cases:create', 'cases:contribute', 'cases:review', 'cases:respond', 'cases:decide', 'cases:publish', 'queue:manage', 'factcheck:ai_request', 'claim_groups:manage', 'reference_facts:write', 'reference_facts:validate'] },
  { key: 'discussions', permissions: ['discussions:read', 'discussions:post', 'discussions:moderate'] },
  { key: 'accounts', permissions: ['users:read', 'users:restrict', 'users:manage', 'users:ban', 'roles:manage', 'permissions:manage_others', 'permissions:manage_self', 'hierarchy:bypass'] },
  { key: 'sources', permissions: ['registry:read', 'registry:write', 'watchlist:read', 'watchlist:write', 'badges:read_public', 'badges:submit', 'badges:read', 'badges:manage'] },
  { key: 'operations', permissions: ['usage:read', 'quotas:manage', 'errors:read', 'errors:manage', 'audit:read', 'ops:execute'] },
];

export const CRITICAL: ReadonlySet<string> = new Set([
  'users:manage', 'users:ban', 'roles:manage', 'permissions:manage_others', 'permissions:manage_self',
  'hierarchy:bypass', 'quotas:manage', 'audit:read', 'ops:execute',
]);

/* What a visitor without an account may do (Tower's "Visitors" role by default). */
export const VISITOR_PERMISSIONS: readonly string[] = ['cases:read_public', 'discussions:read', 'registry:read', 'badges:read_public', 'badges:submit'];
