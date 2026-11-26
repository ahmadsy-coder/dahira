export const writeAudit = (tx, { organizationId, actorId, action, entity, entityId, meta }) =>
  tx.auditLog.create({ data: { organizationId, actorId, action, entity, entityId, meta } });
