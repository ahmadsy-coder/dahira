// Le jeton d'accès reste en mémoire (jamais dans localStorage), comme prévu par la conception.
let token: string | null = null;
export const setToken = (t: string | null) => { token = t; };

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: init.method ?? 'GET',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? 'ERROR', data?.error?.message ?? 'Erreur');
  return data as T;
}

export type Me = {
  id: string; fullName: string; email: string; role: string;
  permissions: { financeScope: 'FULL' | 'STATUS_ONLY'; assignableRoles: string[]; canCreateMember: boolean; canGrantFinanceAccess: boolean; canRecordPayments: boolean };
};
export type Member = { id: string; memberNumber: number; fullName: string; role: string; status: string; contributionStatus: string; totalDue?: number; totalPaid?: number };
export type Contribution = { id: string; membershipId: string; memberName?: string; title: string; dueDate: string; status: string; amountDue?: number; amountPaid?: number };

export const fcfa = (n?: number) => (n === undefined ? '—' : `${n.toLocaleString('fr-FR')} XOF`);
