import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { AppError } from './errors.js';

// L'organisation est toujours celle du membership du token (mono-Dahira), jamais un ID envoyé par le client.
export const protect = async (req, res, next) => {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) throw new AppError(401, 'UNAUTHENTICATED', 'Authentification requise');
  let payload;
  try { payload = jwt.verify(h.slice(7), env.JWT_SECRET, { algorithms: ['HS256'] }); }
  catch { throw new AppError(401, 'UNAUTHENTICATED', 'Session invalide ou expirée'); }
  // Relu en base à chaque requête : une révocation (ex. D-15) prend effet immédiatement.
  const user = await prisma.user.findUnique({ where: { id: payload.sub }, include: { membership: true } });
  if (!user?.isActive || user.membership?.status !== 'ACTIVE') throw new AppError(401, 'UNAUTHENTICATED', 'Compte inactif');
  req.user = user;
  req.membership = user.membership;
  next();
};

export const can = (check) => (req, res, next) => {
  if (!check(req.membership)) throw new AppError(403, 'FORBIDDEN', 'Action non autorisée');
  next();
};
