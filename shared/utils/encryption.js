const crypto = require('crypto');

const ALGORITHM = 'aes-256-cbc';

function getKey() {
  const hex = process.env.ENCRYPTION_KEY || '';
  if (hex.length < 64) throw new Error('ENCRYPTION_KEY must be 64 hex chars (32 bytes)');
  return Buffer.from(hex.slice(0, 64), 'hex');
}

function encrypt(text) {
  if (!text) return text;
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  let enc = cipher.update(text, 'utf8', 'hex');
  enc += cipher.final('hex');
  return `enc:${iv.toString('hex')}:${enc}`;
}

function decrypt(text) {
  if (!text) return text;
  if (!text.startsWith('enc:')) return text; // legacy plain
  const [, ivHex, encHex] = text.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), iv);
  let dec = decipher.update(encHex, 'hex', 'utf8');
  dec += decipher.final('utf8');
  return dec;
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function generateToken(prefix = 'nyife') {
  const raw = crypto.randomBytes(32).toString('hex');
  return `${prefix}_${raw}`;
}

module.exports = { encrypt, decrypt, hashToken, generateToken };
