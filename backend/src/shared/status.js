// D-19 : statut calculé côté serveur. Un paiement partiel ne retire pas OVERDUE tant qu'il reste un solde.
export const computeStatus = ({ amountDue, amountPaid, dueDate, status }, now = new Date()) => {
  if (status === 'CANCELLED') return 'CANCELLED';
  if (amountPaid >= amountDue) return 'PAID';
  if (now > new Date(dueDate)) return 'OVERDUE';
  return amountPaid > 0 ? 'PARTIAL' : 'PENDING';
};
