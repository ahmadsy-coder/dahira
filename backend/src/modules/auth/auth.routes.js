import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/env.js';
import { AppError } from '../../shared/errors.js';
import { protect } from '../../shared/auth.middleware.js';
import { permissionsFor } from '../../shared/permissions.js';

const r = Router();
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
// Hash factice : on compare toujours, pour ne pas révéler si l'email existe par le temps de réponse
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 12);

r.post('/login', async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() }, include: { membership: true } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok || !user.isActive || user.membership?.status !== 'ACTIVE') {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Identifiants invalides');
  }
  const accessToken = jwt.sign({ sub: user.id }, env.JWT_SECRET, { algorithm: 'HS256', expiresIn: env.JWT_EXPIRES_IN });
  res.json({ accessToken });
});

r.get('/me', protect, (req, res) => {
  const { user, membership: m } = req;
  res.json({ id: m.id, fullName: user.fullName, email: user.email, role: m.role, permissions: permissionsFor(m) });
});

export default r;
