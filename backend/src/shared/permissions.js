// Source unique des règles D-13, D-14, D-15, D-31. Le backend s'appuie dessus à chaque endpoint.
// `m` = { id, role, financeGrant } (membership courant).
export const FULL_FINANCE_ROLES = ['ADMIN', 'PRESIDENT', 'FINANCIAL_MANAGER'];
export const PRIVILEGED_ROLES = ['ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'SECRETARY_GENERAL', 'FINANCIAL_MANAGER', 'ORGANIZER'];
export const ALL_ROLES = [...PRIVILEGED_ROLES, 'MEMBER'];

// D-13 / D-31 : 'FULL' (montants de tous) ou 'STATUS_ONLY' (statuts, sans montants individuels)
export const financeScope = (m) =>
  FULL_FINANCE_ROLES.includes(m.role) || (m.role === 'VICE_PRESIDENT' && m.financeGrant === true) ? 'FULL' : 'STATUS_ONLY';

// Montants visibles : les siens toujours, ceux des autres seulement en portée FULL
export const canSeeAmounts = (m, targetMembershipId) => m.id === targetMembershipId || financeScope(m) === 'FULL';

// D-14 : ADMIN attribue tout rôle ; les autres responsables créent uniquement des MEMBER ; MEMBER ne crée rien.
export const assignableRoles = (m) => (m.role === 'ADMIN' ? ALL_ROLES : m.role === 'MEMBER' ? [] : ['MEMBER']);
export const canCreateMember = (m, requestedRole = 'MEMBER') => assignableRoles(m).includes(requestedRole);

// D-15 : seul ADMIN accorde/retire l'autorisation financière du vice-président
export const canGrantFinanceAccess = (m) => m.role === 'ADMIN';

// PROPOSITION À VALIDER (non décidée dans D-13..D-31 pour les cotisations) : même population que D-26.
export const canRecordPayments = (m) => financeScope(m) === 'FULL';
export const canCreateContribution = canRecordPayments;

export const permissionsFor = (m) => ({
  financeScope: financeScope(m),
  assignableRoles: assignableRoles(m),
  canCreateMember: assignableRoles(m).length > 0,
  canGrantFinanceAccess: canGrantFinanceAccess(m),
  canRecordPayments: canRecordPayments(m),
});
