const crypto = require('node:crypto');
const { APP_CONFIG } = require('./config');

function createId(prefix) {
  return `${String(prefix || 'DAT').toUpperCase()}-${Date.now()}-${crypto.randomInt(100, 1000)}`;
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(value));
}

function normalizePhone(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.startsWith('62')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(password, storedValue) {
  const stored = String(storedValue || '');
  const [scheme, salt, hash] = stored.split('$');

  if (scheme === 'scrypt' && salt && hash) {
    const actual = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(hash, 'hex');
    return expected.length === actual.length && crypto.timingSafeEqual(actual, expected);
  }

  if (scheme === 'sha256' && salt && hash) {
    const actual = crypto.createHash('sha256').update(`${salt}:${password}`).digest();
    const expected = Buffer.from(hash, 'hex');
    return expected.length === actual.length && crypto.timingSafeEqual(actual, expected);
  }

  return stored.length > 0 && stored === String(password);
}

function parseFaceDescriptor(value) {
  try {
    const parsed = Array.isArray(value) ? value : JSON.parse(String(value || ''));
    if (!Array.isArray(parsed) || parsed.length !== 128) return null;
    const numbers = parsed.map(Number);
    return numbers.every(Number.isFinite) ? numbers : null;
  } catch {
    return null;
  }
}

function verifyFaceMatch(inputValue, frontValue, multiValue) {
  const input = parseFaceDescriptor(inputValue);
  const candidates = [];
  const front = parseFaceDescriptor(frontValue);
  if (front) candidates.push(front);

  try {
    const multi = typeof multiValue === 'string' ? JSON.parse(multiValue) : multiValue;
    for (const pose of ['front', 'right', 'left']) {
      const descriptor = parseFaceDescriptor(multi && multi[pose]);
      if (descriptor) candidates.push(descriptor);
    }
  } catch {
    // Ignore malformed legacy descriptors if another valid descriptor is available.
  }

  if (candidates.length === 0) return { matched: false, distance: Infinity };
  if (!input) return { matched: false, distance: Infinity };

  const distance = Math.min(...candidates.map(candidate => {
    const squared = candidate.reduce((sum, value, index) => {
      const difference = value - input[index];
      return sum + difference * difference;
    }, 0);
    return Math.sqrt(squared);
  }));
  return { matched: distance <= APP_CONFIG.faceMatchThreshold, distance };
}

function sanitizeUser(user) {
  if (!user) return null;
  const safe = { ...user };
  for (const field of [
    'Password', 'PasswordHash', 'FaceData', 'FaceDescriptors',
    'FaceFront_URL', 'FaceRight_URL', 'FaceLeft_URL'
  ]) {
    delete safe[field];
  }
  return safe;
}

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function normalizeRecordDates(record) {
  return Object.fromEntries(Object.entries(record).map(([key, value]) => [
    key,
    value && typeof value.toDate === 'function' ? value.toDate().toISOString() : value
  ]));
}

function makeSessionToken() {
  return crypto.randomBytes(32).toString('base64url');
}

function tokenDigest(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

module.exports = {
  createId,
  normalizeEmail,
  isValidEmail,
  normalizePhone,
  hashPassword,
  verifyPassword,
  parseFaceDescriptor,
  verifyFaceMatch,
  sanitizeUser,
  escapeHtml,
  normalizeRecordDates,
  makeSessionToken,
  tokenDigest
};
