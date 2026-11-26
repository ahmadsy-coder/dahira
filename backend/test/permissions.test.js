import test from 'node:test';
import assert from 'node:assert/strict';
import { financeScope, canSeeAmounts, canCreateMember, assignableRoles, canGrantFinanceAccess } from '../src/shared/permissions.js';
import { computeStatus } from '../src/shared/status.js';

const m = (role, financeGrant = false, id = role) => ({ id, role, financeGrant });

test('D-13/D-31 : portée financière par rôle', () => {
  for (const r of ['ADMIN', 'PRESIDENT', 'FINANCIAL_MANAGER']) assert.equal(financeScope(m(r)), 'FULL');
  for (const r of ['SECRETARY_GENERAL', 'ORGANIZER', 'MEMBER']) assert.equal(financeScope(m(r)), 'STATUS_ONLY');
});

test("D-15 : le vice-président n'a accès que si ADMIN a accordé l'autorisation", () => {
  assert.equal(financeScope(m('VICE_PRESIDENT', false)), 'STATUS_ONLY');
  assert.equal(financeScope(m('VICE_PRESIDENT', true)), 'FULL');
  assert.equal(canGrantFinanceAccess(m('ADMIN')), true);
  for (const r of ['PRESIDENT', 'VICE_PRESIDENT', 'FINANCIAL_MANAGER']) assert.equal(canGrantFinanceAccess(m(r)), false);
});

test('D-13 : un membre voit ses montants mais pas ceux des autres', () => {
  const me = m('MEMBER', false, 'a');
  assert.equal(canSeeAmounts(me, 'a'), true);
  assert.equal(canSeeAmounts(me, 'b'), false);
  assert.equal(canSeeAmounts(m('SECRETARY_GENERAL', false, 's'), 'b'), false);
});

test('D-14 : attribution des rôles', () => {
  assert.equal(canCreateMember(m('ADMIN'), 'PRESIDENT'), true);
  assert.equal(canCreateMember(m('PRESIDENT'), 'MEMBER'), true);
  for (const r of ['PRESIDENT', 'VICE_PRESIDENT', 'SECRETARY_GENERAL', 'FINANCIAL_MANAGER', 'ORGANIZER']) {
    assert.equal(canCreateMember(m(r), 'ADMIN'), false, `${r} ne doit pas créer un ADMIN`);
    assert.equal(canCreateMember(m(r), 'PRESIDENT'), false);
  }
  assert.deepEqual(assignableRoles(m('MEMBER')), []);
});

test('D-19 : statuts de cotisation', () => {
  const now = new Date('2026-12-01');
  const base = { amountDue: 1000, dueDate: '2026-11-01', status: 'PENDING' };
  assert.equal(computeStatus({ ...base, amountPaid: 0 }, now), 'OVERDUE');
  assert.equal(computeStatus({ ...base, amountPaid: 400 }, now), 'OVERDUE'); // un paiement partiel ne retire pas le retard
  assert.equal(computeStatus({ ...base, amountPaid: 1000 }, now), 'PAID');
  assert.equal(computeStatus({ ...base, dueDate: '2027-01-01', amountPaid: 400 }, now), 'PARTIAL');
  assert.equal(computeStatus({ ...base, dueDate: '2027-01-01', amountPaid: 0 }, now), 'PENDING');
});
