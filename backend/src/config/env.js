import 'dotenv/config';
const need = (k) => { if (!process.env[k]) throw new Error(`Variable manquante : ${k}`); return process.env[k]; };
export const env = {
  DATABASE_URL: need('DATABASE_URL'),
  JWT_SECRET: need('JWT_SECRET'),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '15m',
  PORT: Number(process.env.PORT || 4000),
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173',
};
if (env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET doit faire au moins 32 caractères');
