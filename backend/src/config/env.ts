import dotenv from 'dotenv';
import { z } from 'zod';

const staging = process.env.NODE_ENV === 'staging';
if (!staging) dotenv.config({ quiet: true });

const stagingAddress = z.string().refine(value => {
  // URL parsing can silently remove tabs and line breaks from the raw input.
  if (/\p{Cc}/u.test(value)) return false;
  if (value !== value.trim() || !/^postgres(?:ql)?:\/\/[^/]/i.test(value)) return false;
  try {
    const address = new URL(value);
    return address.hostname.length > 0;
  } catch {
    return false;
  }
});

const secret = z.string().min(10).refine(value => !staging || value.trim().length > 0);
const envSchema = z.object({
  PORT: z.string().default('5000'),
  NODE_ENV: z.enum(['development', 'production', 'test', 'staging'])
    .default('development').refine(mode => mode !== 'staging' || staging),
  DATABASE_URL: staging ? stagingAddress : z.string().url(),
  JWT_ACCESS_SECRET: secret,
  JWT_REFRESH_SECRET: secret,
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
});

const result = envSchema.safeParse(process.env);
if (!result.success) {
  const key = result.error.issues[0].path[0];
  const field = typeof key === 'string' && Object.hasOwn(envSchema.shape, key) ? key : 'NODE_ENV';
  const reason = process.env[field]?.trim() ? 'invalid' : 'missing';
  console.error('startup configuration', field, reason);
  process.exit(1);
}

export const env = result.data;
