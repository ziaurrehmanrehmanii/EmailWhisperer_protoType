const crypto = require('crypto');

const ALGO = 'aes-256-gcm';
const KEY_LEN = 32; // 256 bits

function getKey() {
  const k = process.env.ENCRYPTION_KEY;
  if (!k) throw new Error('ENCRYPTION_KEY not set');
  // allow raw 32-byte key or passphrase
  if (k.length === KEY_LEN) return Buffer.from(k, 'utf8');
  // derive key from passphrase
  return crypto.createHash('sha256').update(k).digest();
}

function encrypt(plain) {
  const key = getKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, key, iv, { authTagLength: 16 });
  let encrypted = cipher.update(plain, 'utf8');
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64');
}

function decrypt(b64) {
  const key = getKey();
  const data = Buffer.from(b64, 'base64');
  const iv = data.slice(0, 12);
  const tag = data.slice(12, 28);
  const encrypted = data.slice(28);
  const decipher = crypto.createDecipheriv(ALGO, key, iv, { authTagLength: 16 });
  decipher.setAuthTag(tag);
  let out = decipher.update(encrypted);
  out = Buffer.concat([out, decipher.final()]);
  return out.toString('utf8');
}

module.exports = { encrypt, decrypt };
