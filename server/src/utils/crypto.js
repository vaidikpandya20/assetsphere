import crypto from 'crypto';
import { hash, verify } from '@node-rs/argon2';

// Argon2id parameters (OWASP recommended baseline)
const ARGON2_OPTIONS = {
  algorithm: 2, // Argon2id
  memoryCost: 19456, // 19 MiB
  timeCost: 2,
  parallelism: 1,
};

export async function hashPassword(plainPassword) {
  return hash(plainPassword, ARGON2_OPTIONS);
}

export async function verifyPassword(passwordHash, plainPassword) {
  try {
    return await verify(passwordHash, plainPassword);
  } catch {
    return false;
  }
}

export function generateOpaqueToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function sha256(input) {
  return crypto.createHash('sha256').update(String(input)).digest('hex');
}

export function safeEqualHex(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

export function generateInviteCode(prefix = 'ORG') {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const cleanPrefix = prefix.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 3) || 'ORG';
  let suffix = '';
  const bytes = crypto.randomBytes(5);
  for (let i = 0; i < 5; i += 1) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `AS-${cleanPrefix}-${suffix}`;
}
