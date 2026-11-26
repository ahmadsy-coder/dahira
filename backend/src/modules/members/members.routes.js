import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../shared/errors.js';
import { protect, can } from '../../shared/auth.middleware.js';
import { ALL_ROLES, canCreateMember, canGrantFinanceAccess, canSeeAmounts, assignableRoles } from '../../shared/permissions.js';
import { computeStatus } from '../../shared/status.js';
import { writeAudit } from '../../shared/audit.js';

const r = Router();
r.use(protect);

// D-13 : DTO explicite. Les montants des autres ne sortent que si la politique l'autorise.
const toDto = (m, viewer, now = new Date()) => {
  const statuses = m.contributions.map((c) => computeStatus(c, now));
  const dto = {
    id: m.id, memberNumber: m.memberNumber, fullName: m.user.fullName, role: m.role, status: m.status,
    contributionStatus: statuses.includes('OVERDUE') ? 'OVERDUE' : statuses.some((s) => s !== 'PAID') ? 'PENDING' : 'UP_TO_DATE',
  };
  if (canSeeAmounts(viewer, m.id)) {
    dto.totalDue = m.contributions.reduce((s, c) => s + c.amountDue, 0);
    dto.totalPaid = m.contributions.reduce((s, c) => s + c.amountPaid, 0);
  }
  return dto;
};

r.get('/', async (req, res) => {
  const list = await prisma.membership.findMany({
    where: { organizationId: req.membership.organizationId },
    include: { user: { select: { fullName: true } }, contributions: { where: { status: { not: 'CANCELLED' } } } },
    orderBy: { memberNumber: 'asc' },
  });
  res.json(list.map((m) => toDto(m, req.membership)));
});

const createSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(10).max(128),
  role: z.enum(ALL_ROLES).default('MEMBER'),
});

// D-14 : rôle contrôlé côté serveur ; création de nouveaux comptes seulement (pas d'auto-attribution) ; audit.
r.post('/', can((m) => assignableRoles(m).length > 0), async (req, res) => {
  const body = createSchema.parse(req.body);
  if (!canCreateMember(req.membership, body.role)) throw new AppError(403, 'FORBIDDEN', 'Rôle non attribuable par votre profil');
  const passwordHash = await bcrypt.hash(body.password, 12);
  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { email: body.email.toLowerCase(), fullName: body.fullName, passwordHash, membership: { create: { organizationId: req.membership.organizationId, role: body.role } } },
      include: { membership: true },
    });
    await writeAudit(tx, { organizationId: req.membership.organizationId, actorId: req.membership.id, action: 'MEMBER_CREATED', entity: 'Membership', entityId: user.membership.id, meta: { role: body.role } });
    return user.membership;
  });
  res.status(201).json({ id: created.id, role: created.role });
});

// D-15 : seul ADMIN ; cible = vice-président ; effet immédiat ; audité.
r.patch('/:id/finance-access', can(canGrantFinanceAccess), async (req, res) => {
  const { granted } = z.object({ granted: z.boolean() }).parse(req.body);
  const target = await prisma.membership.findFirst({ where: { id: req.params.id, organizationId: req.membership.organizationId } });
  if (!target) throw new AppError(404, 'NOT_FOUND', 'Membre introuvable');
  if (target.role !== 'VICE_PRESIDENT') throw new AppError(409, 'INVALID_TARGET', 'Cette autorisation ne concerne que le vice-président');
  await prisma.$transaction(async (tx) => {
    await tx.membership.update({ where: { id: target.id }, data: { financeGrant: granted } });
    await writeAudit(tx, { organizationId: target.organizationId, actorId: req.membership.id, action: granted ? 'FINANCE_ACCESS_GRANTED' : 'FINANCE_ACCESS_REVOKED', entity: 'Membership', entityId: target.id });
  });
  res.json({ id: target.id, financeGrant: granted });
});

export default r;
