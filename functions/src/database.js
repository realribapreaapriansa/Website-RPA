const admin = require('firebase-admin');
const { APP_CONFIG, resolveCollection } = require('./config');
const { createId, hashPassword, normalizeRecordDates, sanitizeUser } = require('./utils');

function initializeAdmin() {
  if (admin.apps.length > 0) return;
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (serviceAccountJson) {
    const serviceAccount = JSON.parse(serviceAccountJson);
    if (serviceAccount.project_id !== APP_CONFIG.firebaseProjectId) {
      throw new Error(`Service account harus berasal dari project ${APP_CONFIG.firebaseProjectId}.`);
    }
    serviceAccount.private_key = String(serviceAccount.private_key || '').replace(/\\n/g, '\n');
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId: APP_CONFIG.firebaseProjectId
    });
    return;
  }
  if (process.env.VERCEL) {
    throw new Error('Secret FIREBASE_SERVICE_ACCOUNT_JSON belum diatur pada deployment Vercel.');
  }
  admin.initializeApp({ projectId: APP_CONFIG.firebaseProjectId });
}

const db = () => {
  initializeAdmin();
  return admin.firestore();
};
const MEDIA_FIELDS = new Set([
  'HeroImage_URL', 'Avatar_URL', 'Cover_URL', 'Logo_URL', 'Favicon_URL',
  'CoverImage_URL', 'Image_URL', 'File_URL', 'Preview_URL', 'Download_URL',
  'Profile_Image_URL'
]);
const PUBLIC_COLLECTIONS = new Set(APP_CONFIG.publicReadCollections);
const LOGIN_COLLECTIONS = new Set(APP_CONFIG.loginRequiredCollections);

function assertCollectionName(name) {
  if (!/^[A-Za-z][A-Za-z0-9_]{0,99}$/.test(name) || name.startsWith('Private_') || name === 'Sessions') {
    throw new Error('Nama koleksi tidak valid atau tidak dapat diakses.');
  }
}

function primaryKey(collectionName, record) {
  return APP_CONFIG.schemas[collectionName]?.id ||
    Object.keys(record).find(field => /id$/i.test(field)) ||
    `${collectionName}ID`;
}

function makeDefaultStatus(collectionName) {
  return ['Users', 'Gallery'].includes(collectionName) ? 'active' : 'publish';
}

function requesterIsAdmin(requester) {
  return Boolean(requester?.authenticated && requester.role === 'SuperAdmin');
}

function requesterIsOwner(record, requester, collectionName) {
  if (!requester?.authenticated) return false;
  const ownerId = collectionName === 'Live_Chat'
    ? (record.Sender_ID || record.UserID || record.Sender_Name)
    : (record.UserID || record.User || record.Sender_ID);
  return String(ownerId || '') === String(requester.userId || '') ||
    String(ownerId || '') === String(requester.fullName || '');
}

function convertLegacyRecord(requestedName, targetName, record) {
  if (requestedName === 'Home') {
    return { ...record, HomeID: record.ProfileID, Description: record.Hero_Description || record.Description || '' };
  }
  if (requestedName === 'Contact') {
    return { ...record, ContactID: record.ProfileID, Address: record.Location || record.Address || '' };
  }
  if (requestedName === 'Dynamic_Menu' && targetName === 'Social_Links') {
    return { ...record, MenuID: record.SocialID, Label: record.Platform, Position: record.SortOrder };
  }
  if (requestedName === 'Bantuan') {
    return { ...record, ID: record.HelpLegalID, Kategori: record.SubCategory, Judul: record.Title, Konten: record.Content };
  }
  if (requestedName === 'Privacy_Policy') return { ...record, PolicyID: record.HelpLegalID };
  return record;
}

function normalizeLegacyInput(requestedName, input) {
  const data = { ...(input || {}) };
  if (requestedName === 'Home') {
    data.ProfileID = data.ProfileID || data.HomeID;
    data.Hero_Description = data.Hero_Description || data.Description;
    delete data.HomeID;
    delete data.Description;
  } else if (requestedName === 'Contact') {
    data.ProfileID = data.ProfileID || data.ContactID;
    data.Location = data.Location || data.Address;
    delete data.ContactID;
    delete data.Address;
  } else if (requestedName === 'Dynamic_Menu') {
    data.SocialID = data.SocialID || data.MenuID;
    data.Platform = data.Platform || data.Label;
    data.SortOrder = data.SortOrder || data.Position;
    delete data.MenuID;
    delete data.Label;
    delete data.Position;
  } else if (requestedName === 'Bantuan') {
    data.HelpLegalID = data.HelpLegalID || data.ID;
    data.Category = data.Category || 'bantuan';
    data.SubCategory = data.SubCategory || data.Kategori;
    data.Title = data.Title || data.Judul;
    data.Content = data.Content || data.Konten;
    delete data.ID;
    delete data.Kategori;
    delete data.Judul;
    delete data.Konten;
  } else if (requestedName === 'Privacy_Policy' || requestedName === 'Terms_Conditions') {
    data.HelpLegalID = data.HelpLegalID || data.PolicyID;
    data.Category = data.Category || resolveCollection(requestedName).category;
    delete data.PolicyID;
  } else if (requestedName === 'Visitor_Consents') {
    data.Action = data.Action || 'LEGAL_CONSENT';
    data.TargetSheet = data.TargetSheet || 'Visitor_Consents';
    data.Description = data.Description || JSON.stringify(data);
    data.LogID = data.LogID || data.ConsentID;
  }
  return data;
}

function publicUserRecord(record) {
  return {
    UserID: record.UserID || '',
    FullName: record.FullName || '',
    Username: record.Username || '',
    Role: record.Role || 'Visitor',
    CreatedAt: record.CreatedAt || '',
    Status: record.Status || 'active'
  };
}

async function readRecords(requestedName, requester, includeDeleted = false) {
  const mapping = resolveCollection(requestedName);
  const targetName = mapping.target;
  assertCollectionName(targetName);
  const isAdmin = requesterIsAdmin(requester);

  if (!isAdmin && !PUBLIC_COLLECTIONS.has(targetName) && !LOGIN_COLLECTIONS.has(targetName)) {
    throw new Error(`Akses ditolak untuk membaca koleksi ${targetName}.`);
  }
  if (LOGIN_COLLECTIONS.has(targetName) && !isAdmin && requester?.role !== 'Visitor') {
    throw new Error('Silakan login dengan akun Visitor untuk membaca data ini.');
  }

  const snapshot = await db().collection(targetName).get();
  let rows = snapshot.docs.map(document => ({
    ...normalizeRecordDates(document.data()),
    id: document.id
  }));
  rows = rows.filter(record => includeDeleted || (record.Status !== 'trash' && record.is_deleted !== true));

  if (mapping.category) {
    rows = rows.filter(record => String(record.Category || '').toLowerCase() === mapping.category);
  }
  rows = rows.map(record => convertLegacyRecord(requestedName, targetName, record));

  if (targetName === 'Visitor_Attendance' && !isAdmin) {
    rows = rows.map(record => ({
      AttendanceID: record.AttendanceID || '',
      Timestamp: record.Timestamp || '',
      FullName: record.FullName || '',
      Age: record.Age || ''
    }));
  }

  if (targetName === 'Users') {
    if (isAdmin) {
      rows = rows.map(record => {
        const safe = sanitizeUser(record);
        if (safe.Password) safe.Password = '••••••••';
        return safe;
      });
    } else {
      rows = rows.map(record => {
        if (requester?.authenticated && String(record.UserID) === String(requester.userId)) {
          return sanitizeUser(record);
        }
        return publicUserRecord(record);
      }));
    }
  }

  if (targetName === 'System_Logs' && !isAdmin) {
    rows = rows.filter(record =>
      String(record.User || '').toLowerCase() === String(requester?.userId || '').toLowerCase() ||
      String(record.User || '').toLowerCase() === String(requester?.email || '').toLowerCase()
    );
  }
  if (targetName === 'Bookmarks' && !isAdmin) {
    rows = rows.filter(record => String(record.UserID || '') === String(requester.userId));
  }
  if (targetName === 'Live_Chat' && !isAdmin) {
    rows = rows.filter(record => {
      if (record.Room === 'Global') return true;
      if (!requester?.authenticated || !['Visitor', 'Guest'].includes(requester.role) || record.Room !== 'Admin') {
        return false;
      }
      const isOwnMessage = String(record.Sender_ID || '') === String(requester.userId) ||
        String(record.Sender_Email || '').toLowerCase() === String(requester.email || '').toLowerCase();
      const isReplyToRequester = String(record.Recipient_ID || '') === String(requester.userId) ||
        String(record.Recipient_Email || '').toLowerCase() === String(requester.email || '').toLowerCase();
      return isOwnMessage || isReplyToRequester;
    });
  }

  let headers = APP_CONFIG.schemas[targetName]?.headers || [
    ...new Set(rows.flatMap(record => Object.keys(record)))
  ];
  if (targetName === 'Users') {
    const privateFields = new Set([
      'Password', 'FaceData', 'FaceDescriptors',
      'FaceFront_URL', 'FaceRight_URL', 'FaceLeft_URL'
    ]);
    headers = headers.filter(header => !privateFields.has(header));
  }
  return { headers, data: rows };
}

async function normalizeMediaFields(data) {
  const normalized = { ...data };
  for (const [field, value] of Object.entries(normalized)) {
    if (typeof value === 'string' && /^data:[^;]+;base64,/i.test(value)) {
      const fieldHint = MEDIA_FIELDS.has(field) ? ` Isi ${field} dengan URL file publik.` : '';
      throw new Error(`Unggahan dinonaktifkan.${fieldHint}`);
    }
  }
  delete normalized._uploadedFileName;
  return normalized;
}

async function writeSystemLog(user, action, targetCollection, targetId, oldData, description) {
  const record = {
    LogID: createId('LOG'),
    Timestamp: new Date().toISOString(),
    User: String(user || 'System'),
    Action: String(action || 'ACTIVITY'),
    TargetSheet: String(targetCollection || ''),
    TargetID: String(targetId || ''),
    OldData: oldData ? JSON.stringify(oldData).slice(0, 45000) : '',
    Description: String(description || '')
  };
  await db().collection('System_Logs').doc(record.LogID).set(record);
}

async function insertRecord(requestedName, rawData, actor, requester, skipLog = false) {
  const mapping = resolveCollection(requestedName);
  const target = mapping.target;
  assertCollectionName(target);
  const data = await normalizeMediaFields(normalizeLegacyInput(requestedName, rawData));
  if (requestedName === 'Visitor_Consents') data.User = requester?.authenticated ? requester.userId : 'Public';
  if (mapping.category && !data.Category) data.Category = mapping.category;

  const key = primaryKey(target, data);
  if (!data[key]) data[key] = createId(APP_CONFIG.schemas[target]?.prefix || 'DAT');
  const now = new Date().toISOString();
  for (const field of ['Timestamp', 'CreatedAt', 'Date', 'PublishDate']) {
    if (!data[field]) data[field] = now;
  }
  if (APP_CONFIG.schemas[target]?.headers.includes('Status') && !data.Status) {
    data.Status = makeDefaultStatus(target);
  }
  if (target === 'Users' && data.Password) data.Password = hashPassword(data.Password);

  if (!requesterIsAdmin(requester)) {
    const isVisitor = Boolean(requester?.authenticated && requester.role === 'Visitor');
    const allowed = APP_CONFIG.publicInsertCollections.includes(target) ||
      (isVisitor && APP_CONFIG.visitorInsertCollections.includes(target));
    if (!allowed) throw new Error(`Anda tidak memiliki izin menambahkan data pada ${target}.`);
    if (target === 'Live_Chat') {
      const permitted = ['Sender_ID', 'Sender_Email', 'Sender_Name', 'Sender_Role', 'Room', 'Message', 'Timestamp'];
      for (const field of Object.keys(data)) if (!permitted.includes(field)) delete data[field];
      data.Sender_ID = requester?.authenticated ? requester.userId : 'Public';
      data.Sender_Role = requester?.authenticated ? requester.role : 'Visitor';
      data.Sender_Email = requester?.authenticated ? requester.email : '';
      data.Message = String(data.Message || '').trim().slice(0, 4000);
      if (!data.Message) throw new Error('Pesan tidak boleh kosong.');
    }
    if (target === 'System_Logs') {
      const permitted = ['LogID', 'Timestamp', 'User', 'Action', 'TargetSheet', 'TargetID', 'OldData', 'Description'];
      for (const field of Object.keys(data)) if (!permitted.includes(field)) delete data[field];
    }
  }

  const ref = db().collection(target).doc(String(data[key]));
  await ref.set(data);
  if (!skipLog) {
    await writeSystemLog(actor, 'INSERT', target, data[key], null, `Menambahkan data baru pada ${target}`);
  }
  return { id: data[key], data };
}

async function updateRecord(requestedName, rawData, actor, requester) {
  const target = resolveCollection(requestedName).target;
  assertCollectionName(target);
  const legacyData = normalizeLegacyInput(requestedName, rawData);
  const key = primaryKey(target, legacyData);
  const rawIdField = Object.keys(legacyData || {}).find(field => /id$/i.test(field));
  const targetId = String(rawData?.id || legacyData?.[key] || legacyData?.[rawIdField] || '').trim();
  if (!targetId) throw new Error('ID data wajib disertakan untuk pembaruan.');

  const ref = db().collection(target).doc(targetId);
  const snapshot = await ref.get();
  if (!snapshot.exists) throw new Error(`Data dengan ID "${targetId}" tidak ditemukan pada ${target}.`);
  const existing = snapshot.data();
  const isAdmin = requesterIsAdmin(requester);
  const isOwnerEdit = ['Users', 'Bookmarks', 'Live_Chat'].includes(target) &&
    requesterIsOwner(existing, requester, target);
  if (!isAdmin && !isOwnerEdit) throw new Error(`Anda tidak memiliki izin mengubah ${target}.`);

  const incoming = await normalizeMediaFields(legacyData);
  delete incoming.id;
  delete incoming[key];
  if (!isAdmin) {
    const editableFields = {
      Users: new Set(['FullName']),
      Bookmarks: new Set(['Status']),
      Live_Chat: new Set(['Message'])
    }[target] || new Set();
    for (const field of Object.keys(incoming)) {
      if (!editableFields.has(field)) delete incoming[field];
    }
    if (target === 'Live_Chat') incoming.Message = String(incoming.Message || '').trim().slice(0, 4000);
  } else if (target === 'Users' && incoming.Password && incoming.Password !== '••••••••') {
    incoming.Password = hashPassword(incoming.Password);
  } else {
    delete incoming.Password;
  }
  if (Object.keys(incoming).length === 0) throw new Error('Tidak ada kolom yang diizinkan untuk diperbarui.');
  if (APP_CONFIG.schemas[target]?.headers.includes('UpdatedAt') || Object.hasOwn(existing, 'UpdatedAt')) {
    incoming.UpdatedAt = new Date().toISOString();
  }
  await ref.set(incoming, { merge: true });

  await writeSystemLog(actor, 'UPDATE', target, targetId, existing, `Memperbarui data pada ${target}`);
  return { id: targetId, data: { ...existing, ...incoming, [key]: targetId } };
}

async function deleteRecord(requestedName, id, actor, requester) {
  const target = resolveCollection(requestedName).target;
  assertCollectionName(target);
  if (!requesterIsAdmin(requester) && !requester?.authenticated) {
    throw new Error('Silakan login untuk menghapus data.');
  }
  if (!requesterIsAdmin(requester) && !['Bookmarks', 'Live_Chat'].includes(target)) {
    throw new Error('Hanya SuperAdmin yang dapat menghapus data ini.');
  }
  const ref = db().collection(target).doc(String(id || '').trim());
  const snapshot = await ref.get();
  if (!snapshot.exists) throw new Error('Data tidak ditemukan.');
  const existing = snapshot.data();
  if (!requesterIsAdmin(requester) && !requesterIsOwner(existing, requester, target)) {
    throw new Error('Akses ditolak untuk menghapus data ini.');
  }

  const key = APP_CONFIG.schemas[target]?.id || 'ID';
  if (APP_CONFIG.hardDeleteCollections.includes(target) || !Object.hasOwn(existing, 'Status')) {
    await ref.delete();
    await writeSystemLog(actor, 'DELETE', target, id, existing, `Menghapus permanen data dari ${target}`);
    return { id, deleted: true };
  }
  await ref.update({ Status: 'trash' });
  await writeSystemLog(actor, 'SOFT_DELETE', target, id, existing, 'Memindahkan data ke sampah');
  return { id, status: 'trash', key };
}

async function restoreRecord(requestedName, id, actor, requester) {
  if (!requesterIsAdmin(requester)) throw new Error('Hanya SuperAdmin yang dapat memulihkan data.');
  const target = resolveCollection(requestedName).target;
  assertCollectionName(target);
  const ref = db().collection(target).doc(String(id || '').trim());
  const snapshot = await ref.get();
  if (!snapshot.exists) throw new Error('Data tidak ditemukan.');
  const status = makeDefaultStatus(target);
  await ref.update({ Status: status });
  await writeSystemLog(actor, 'RESTORE', target, id, snapshot.data(), 'Memulihkan data dari sampah');
  return { id, status };
}

module.exports = {
  db,
  readRecords,
  writeSystemLog,
  insertRecord,
  updateRecord,
  deleteRecord,
  restoreRecord,
  normalizeMediaFields,
  requesterIsAdmin,
  requesterIsOwner,
  primaryKey
};
