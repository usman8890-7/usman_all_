import crypto from 'crypto';
import config from '../config/env.js';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;

/**
 * Encrypt sensitive string (e.g. Exchange API Secret / Key) using AES-256-GCM
 */
export function encryptSecret(text: string): { encryptedData: string; iv: string; tag: string } {
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = crypto.scryptSync(config.encryption.secret, 'salt', 32);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const tag = cipher.getAuthTag().toString('hex');

  return {
    encryptedData: encrypted,
    iv: iv.toString('hex'),
    tag,
  };
}

/**
 * Decrypt sensitive string back to plain text
 */
export function decryptSecret(encryptedData: string, ivHex: string, tagHex: string): string {
  const iv = Buffer.from(ivHex, 'hex');
  const tag = Buffer.from(tagHex, 'hex');
  const key = crypto.scryptSync(config.encryption.secret, 'salt', 32);

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}
