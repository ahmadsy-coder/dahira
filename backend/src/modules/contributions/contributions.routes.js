import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../shared/errors.js';
import { protect, can } from '../../shared/auth.middleware.js';
import { canCreateContribution, canRecordPayments, canSeeAmounts } from '../../shared/permissions.js';
import { computeStatus } from '../../shared/status.js';
import { writeAudit } from '../../shared/audit.js';

const r = Router();
r.use(protect);

const toDto = (c, viewer) => {
  const dto = { id: c.id, membershipId: c.membershipId, memberName: c.membership?.user?.fullName, title: c.title, dueDate: c.dueDate, status: computeStatus(c) };
  if (canSeeAmounts(viewer, c.membershipId)) { dto.amountDue = c.amountDue; dto.amountPaid = c.amountPaid; }
  return dto;
};

r.get('/', async (req, res) => {
  const rows = await prisma.contribution.findMany({
    where: { organizationId: req.membership.organizationId },
    include: { membership: { include: { user: { select: { fullName: true } } } } },
    orderBy: { dueDate: 'desc' },
  });
  res.json(rows.map((c) => toDto(c, req.membership)));
});

const createSchema = z.object({
  membershipId: z.string().min(1),
  title: z.string().trim().min(2).max(120),
  amountDue: z.number().int().positive().max(100_000_000),
  dueDate: z.coerce.date(),
});

r.post('/', can(canCreateContribution), async (req, res) => {
  const b = createSchema.parse(req.body);
  const target = await prisma.membership.findFirst({ where: { id: b.membershipId, organizationId: req.membership.organizationId } });
  if (!target) throw new AppError(404, 'NOT_FOUND', 'Membre introuvable');
  const c = await prisma.$transaction(async (tx) => {
    const created = await tx.contribution.create({ data: { ...b, organizationId: req.membership.organizationId } });
    await writeAudit(tx, { organizationId: created.organizationId, actorId: req.membership.id, action: 'CONTRIBUTION_CREATED', entity: 'Contribution', entityId: created.id, meta: { amountDue: b.amountDue } });
    return created;
  });
  res.status(201).json({ id: c.id });
});

const paySchema = z.object({
  amount: z.number().int().positive().max(100_000_000),
  method: z.enum(['CASH', 'BANK_TRANSFER', 'BANK_DEPOSIT']),
  reference: z.string().trim().min(8).max(100), // clé d'idempotence générée par le client
});

// Une seule transaction : verrou de ligne -> relecture -> contrôle du restant -> paiement + agrégat + audit.
r.post('/:id/payments', can(canRecordPayments), async (req, res) => {
  const b = paySchema.parse(req.body);
  const orgId = req.membership.organizationId;
  const result = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw`SELECT id FROM "Contribution" WHERE id = ${req.params.id} AND "organizationId" = ${orgId} FOR UPDATE`;
    if (locked.length === 0) throw new AppError(404, 'NOT_FOUND', 'Cotisation introuvable');
    const c = await tx.contribution.findUnique({ where: { id: req.params.id } });
    const existing = await tx.payment.findUnique({ where: { contributionId_reference: { contributionId: c.id, reference: b.reference } } });
    if (existing) return { payment: existing, replay: true };
    if (c.status === 'CANCELLED') throw new AppError(409, 'CONTRIBUTION_CANCELLED', 'Cotisation annulée');
    const remaining = c.amountDue - c.amountPaid;
    if (b.amount > remaining) throw new AppError(409, 'AMOUNT_EXCEEDS_REMAINING', `Montant supérieur au restant dû (${remaining} XOF)`);
    const payment = await tx.payment.create({ data: { contributionId: c.id, amount: b.amount, method: b.method, reference: b.reference, recordedById: req.membership.id } });
    const amountPaid = c.amountPaid + b.amount;
    await tx.contribution.update({ where: { id: c.id }, data: { amountPaid, status: computeStatus({ ...c, amountPaid }) } });
    await writeAudit(tx, { organizationId: orgId, actorId: req.membership.id, action: 'CONTRIBUTION_PAYMENT_RECORDED', entity: 'Payment', entityId: payment.id, meta: { contributionId: c.id, amount: b.amount, method: b.method } });
    return { payment, replay: false };
  }, { timeout: 5000 });
  res.status(result.replay ? 200 : 201).json({ id: result.payment.id, replay: result.replay });
});

export default r;
