const { APP_CONFIG } = require('./config');
const {
  readRecords,
  writeSystemLog,
  insertRecord,
  updateRecord,
  deleteRecord,
  restoreRecord,
  requesterIsAdmin
} = require('./database');
const {
  sendOtp,
  verifyOtp,
  recordAttendance,
  register,
  login,
  logout,
  resolveRequester,
  restoreSession,
  validateRecovery,
  updateRecovery
} = require('./auth');

function getEmailConfig() {
  return {
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM
  };
}

function respond(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function getAction(payload) {
  return String(payload.action || '').trim();
}

async function handleGetData(payload, requester) {
  const requestedName = String(payload.sheet || payload.table || payload.collection || '').trim();
  if (!requestedName) throw new Error('Nama koleksi wajib diisi.');
  const result = await readRecords(requestedName, requester, payload.includeDeleted === true);
  return { status: 'success', ...result };
}

async function handleInsert(payload, requester) {
  const collectionName = String(payload.sheet || payload.table || '').trim();
  if (!collectionName) throw new Error('Nama koleksi tujuan wajib diisi.');
  const actor = requester.authenticated ? requester.userId : 'Public';
  const result = await insertRecord(collectionName, payload.data || {}, actor, requester);
  return {
    status: 'success',
    message: 'Data berhasil disimpan.',
    ...result
  };
}

async function handleUpdate(payload, requester) {
  const collectionName = String(payload.sheet || payload.table || '').trim();
  if (!collectionName) throw new Error('Nama koleksi tujuan wajib diisi.');
  const actor = requester.authenticated ? requester.userId : 'Public';
  const result = await updateRecord(collectionName, payload.data || {}, actor, requester);
  return { status: 'success', message: 'Data berhasil diperbarui.', ...result };
}

async function handleDelete(payload, requester) {
  const collectionName = String(payload.sheet || payload.table || '').trim();
  const id = payload.data?.id || payload.data?.ID;
  if (!collectionName || !id) throw new Error('Koleksi dan ID data wajib diisi.');
  const actor = requester.authenticated ? requester.userId : 'Public';
  const result = await deleteRecord(collectionName, id, actor, requester);
  return {
    status: 'success',
    message: result.deleted ? 'Data berhasil dihapus.' : 'Data dipindahkan ke sampah.',
    data: result
  };
}

async function handleRestore(payload, requester) {
  const collectionName = String(payload.sheet || payload.table || '').trim();
  const id = payload.data?.id || payload.data?.ID;
  if (!collectionName || !id) throw new Error('Koleksi dan ID data wajib diisi.');
  const actor = requester.authenticated ? requester.userId : 'Public';
  const result = await restoreRecord(collectionName, id, actor, requester);
  return { status: 'success', message: 'Data berhasil dipulihkan.', data: result };
}

async function handleActivityLog(payload, requester) {
  const data = payload.data || {};
  const actor = requester.authenticated ? requester.userId : 'Public';
  await writeSystemLog(
    actor,
    data.action || 'CONTENT_ACTIVITY',
    data.targetSheet || 'Content',
    data.targetId || '',
    null,
    data.description || ''
  );
  return { status: 'success', message: 'Aktivitas berhasil dicatat.' };
}

async function handleUpload() {
  throw new Error('Unggahan file dinonaktifkan pada paket gratis. Gunakan tautan publik dari layanan penyimpanan lain.');
}

async function route(payload, req) {
  const action = getAction(payload);
  if (action === 'ping') {
    return { status: 'success', message: 'RPA API Active', timestamp: new Date().toISOString() };
  }

  const requester = await resolveRequester(payload);
  switch (action) {
    case 'getData':
      return handleGetData(payload, requester);
    case 'getAllData': {
      if (!requesterIsAdmin(requester)) throw new Error('Hanya SuperAdmin yang dapat mengambil semua koleksi.');
      const collections = Object.keys(APP_CONFIG.schemas);
      const data = {};
      await Promise.all(collections.map(async name => {
        const result = await readRecords(name, requester, payload.includeDeleted === true);
        data[name] = result.data;
      }));
      return { status: 'success', data };
    }
    case 'sendOTP':
      return sendOtp(payload.data || {}, getEmailConfig());
    case 'verifyOTP':
    case 'verifyOtp':
      return verifyOtp(payload.data || {});
    case 'attendance':
      return recordAttendance(payload.data || {}, req, getEmailConfig());
    case 'register':
      return register(payload.data || {}, getEmailConfig());
    case 'login':
      return login(payload.data || {}, req);
    case 'logout':
      return logout(payload, requester);
    case 'restoreSession':
      return restoreSession(payload);
    case 'insert':
      return handleInsert(payload, requester);
    case 'update':
      return handleUpdate(payload, requester);
    case 'softDelete':
      return handleDelete(payload, requester);
    case 'restore':
      return handleRestore(payload, requester);
    case 'recoveryCheck':
    case 'verifyRecovery':
    case 'validateRecovery':
      return validateRecovery(payload.data || {});
    case 'recoveryUpdate':
    case 'updateRecovery':
    case 'updateRecoveryData':
    case 'resetPassword':
      return updateRecovery(payload.data || {});
    case 'logActivity':
      return handleActivityLog(payload, requester);
    case 'upload':
    case 'uploadFile':
      return handleUpload();
    default:
      throw new Error(`Aksi tidak dikenali: ${action || '(kosong)'}`);
  }
}

const api = async (req, res) => {
  const allowedOrigins = String(process.env.FRONTEND_ORIGINS || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);
  const origin = String(req.headers.origin || '');
  res.setHeader('Vary', 'Origin');
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  } else if (origin) {
    return respond(res, 403, { status: 'error', message: 'Origin website tidak diizinkan.' });
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '86400');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }
  if (!['GET', 'POST'].includes(req.method)) {
    return respond(res, 405, { status: 'error', message: 'Metode HTTP tidak didukung.' });
  }

  try {
    let payload = req.body || {};
    if (typeof payload === 'string') payload = JSON.parse(payload);
    if (Buffer.isBuffer(payload)) payload = payload.toString('utf8');
    if (typeof payload === 'string') payload = JSON.parse(payload);
    const query = req.query || Object.fromEntries(new URL(req.url, 'https://api.local').searchParams);
    const action = req.method === 'GET'
      ? String(query.action || 'ping')
      : getAction(payload);
    if (req.method === 'GET') payload = { ...query, action };
    const result = await route(payload, req);
    return respond(res, 200, result);
  } catch (error) {
    console.error('API request failed:', error.message);
    const statusCode = /akses ditolak|izin|login|tidak memiliki|SuperAdmin/i.test(error.message) ? 403 : 400;
    return respond(res, statusCode, { status: 'error', message: error.message || 'Terjadi kesalahan server.' });
  }
};

module.exports = { api };
