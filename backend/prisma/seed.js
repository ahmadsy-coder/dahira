import bcrypt from 'bcryptjs';
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const { SEED_ORG_NAME, SEED_ADMIN_NAME, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = process.env;
if (!SEED_ADMIN_EMAIL || !SEED_ADMIN_PASSWORD || SEED_ADMIN_PASSWORD.length < 10) {
  throw new Error('SEED_ADMIN_EMAIL et SEED_ADMIN_PASSWORD (10+ caractères) sont requis');
}
if (await prisma.organization.count()) throw new Error('Une organisation existe déjà (mono-Dahira)');
const org = await prisma.organization.create({ data: { name: SEED_ORG_NAME || 'Dahira' } });
await prisma.user.create({
  data: {
    email: SEED_ADMIN_EMAIL.toLowerCase(),
    fullName: SEED_ADMIN_NAME || 'Administrateur',
    passwordHash: await bcrypt.hash(SEED_ADMIN_PASSWORD, 12),
    membership: { create: { organizationId: org.id, role: 'ADMIN' } },
  },
});
console.log('Organisation et administrateur créés.');
await prisma.$disconnect();
