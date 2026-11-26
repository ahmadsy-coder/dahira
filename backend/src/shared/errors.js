import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(status, code, message, details) { super(message); this.status = status; this.code = code; this.details = details; }
}

export const notFound = (req, res, next) => next(new AppError(404, 'NOT_FOUND', 'Ressource introuvable'));

// Enveloppe : { error: { code, message, details? } } — jamais de stack ni de message interne
export const errorHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Données invalides', details: err.issues.map(i => ({ path: i.path.join('.'), message: i.message })) } });
  }
  if (err instanceof AppError) return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  if (err?.code === 'P2002') return res.status(409).json({ error: { code: 'CONFLICT', message: 'Valeur déjà utilisée' } });
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Erreur interne' } });
};
