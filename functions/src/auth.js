const crypto = require('node:crypto');
const admin = require('firebase-admin');
const { APP_CONFIG } = require('./config');
const { sendOtpEmail, sendNoticeEmail } = require('./email');
const {
  createId,
  hashPassword,
  isValidEmail,
  normalizeEmail,
  normalizePhone,
  sanitizeUser,
  tokenDigest,
  parseFaceDescriptor,
  verifyFaceMatch,
  verifyPassword,
  makeSessionToken
} = require('./utils');
const {
  db,
  writeSystemLog
} = require('./database');

function otpDocumentId(email) {
  return crypto.createHash('sha256').update(normalizeEmail(email)).digest('hex');
}

function hashOtp(email, code) {
  return crypto.createHash('sha256').update(`${normalizeEmail(email)}:${code}`).digest('hex');
}

function safeEqualHex(a, b) {
  const left = Buffer.from(String(a || ''), 'hex');
  const right = Buffer.from(String(b || ''), 'hex');
  return left.length === right.length && left.length > 0 && crypto.timingSafeEqual(left, right);
}

async function getVerifiedOtp(email) {
  const normalizedEmail = normalizeEmail(email);
  const ref = db().collection('Private_OTP').doc(otpDocumentId(normalizedEmail));
  const snapshot = await ref.get();
  if (!snapshot.exists) throw new Error('Silakan minta dan verifikasi kode OTP email terlebih dahulu.');
  const otp = snapshot.data();
  if (Date.now() > otp.expiresAt || !otp.verified) {
    throw new Error('Verifikasi email tidak valid atau telah kedaluwarsa. Minta kode baru.');
  }
  return { ref, otp };
}

async function findUserByIdentifier(identifier) {
  const value = String(identifier || '').trim();
  const lower = value.toLowerCase();
  const phone = normalizePhone(value);
  const snapshot = await db().collection('Users').get();
  return snapshot.docs.map(document => document.data()).find(user =>
    String(user.Username || '').trim().toLowerCase() === lower ||
    normalizeEmail(user.Email) === normalizeEmail(value) ||
    (phone && normalizePhone(user.WhatsApp) === phone)
  ) || null;
}

async function assertUniqueUserFields({ username, email, whatsapp }, excludeUserId = '') {
  const snapshot = await db().collection('Users').get();
  const normalizedUsername = String(username || '').trim().toLowerCase();
  const normalizedEmail = normalizeEmail(email);
  const normalizedPhone = normalizePhone(whatsapp);
  const conflict = snapshot.docs.map(document => document.data()).find(user => {
    if (excludeUserId && String(user.UserID) === String(excludeUserId)) return false;
    return (normalizedUsername && String(user.Username || '').trim().toLowerCase() === normalizedUsername) ||
      (normalizedEmail && normalizeEmail(user.Email) === normalizedEmail) ||
      (normalizedPhone && normalizePhone(user.WhatsApp) === normalizedPhone);
  });
  if (conflict) throw new Error('Username, Email, atau Nomor WhatsApp sudah terdaftar.');
}

async function sendOtp(data, emailConfig) {
  const email = normalizeEmail(data.email);
  if (!isValidEmail(email)) throw new Error('Format alamat email tidak valid.');
  const code = String(crypto.randomInt(1000, 10000));
  const ref = db().collection('Private_OTP').doc(otpDocumentId(email));
  const existing = await ref.get();
  const lastSentAt = existing.exists ? Date.parse(existing.data().createdAt || '') : 0;
  if (Number.isFinite(lastSentAt) && Date.now() - lastSentAt < 30_000) {
    throw new Error('Tunggu 30 detik sebelum meminta kode OTP baru.');
  }
  await ref.set({
    email,
    codeHash: hashOtp(email, code),
    expiresAt: Date.now() + APP_CONFIG.otpExpirySeconds * 1000,
    verified: false,
    attempts: 0,
    createdAt: new Date().toISOString()
  });

  try {
    await sendOtpEmail(email, data.fullName, code, emailConfig);
  } catch (error) {
    await ref.delete();
    console.error('OTP email delivery failed:', error);
    throw new Error('Email OTP tidak dapat dikirim. Periksa konfigurasi Resend pada Vercel.');
  }

  return {
    status: 'success',
    message: `Kode verifikasi 4 digit telah dikirim ke ${email}`,
    expiresInSeconds: APP_CONFIG.otpExpirySeconds
  };
}

async function verifyOtp(data) {
  const email = normalizeEmail(data.email);
  const code = String(data.code || '').trim();
  if (!isValidEmail(email) || !/^\d{4}$/.test(code)) {
    throw new Error('Masukkan email dan 4 digit kode verifikasi yang valid.');
  }

  const ref = db().collection('Private_OTP').doc(otpDocumentId(email));
  const snapshot = await ref.get();
  if (!snapshot.exists) throw new Error('Kode OTP tidak ditemukan atau sudah kedaluwarsa. Silakan kirim ulang.');
  const otp = snapshot.data();
  if (Date.now() > otp.expiresAt) {
    await ref.delete();
    throw new Error('Kode OTP telah kedaluwarsa. Silakan minta kode baru.');
  }
  if (otp.attempts >= 5) {
    await ref.delete();
    throw new Error('Batas percobaan OTP tercapai. Silakan minta kode baru.');
  }
  if (!safeEqualHex(hashOtp(email, code), otp.codeHash)) {
    await ref.update({ attempts: admin.firestore.FieldValue.increment(1) });
    throw new Error('Kode verifikasi OTP salah. Periksa kembali inbox/spam email Anda.');
  }

  await ref.update({ verified: true, verifiedAt: new Date().toISOString() });
  return { status: 'success', message: 'Kode verifikasi email valid.' };
}

async function createSession(user, request) {
  const token = makeSessionToken();
  const expiresAt = Date.now() + APP_CONFIG.sessionExpirySeconds * 1000;
  await db().collection('Sessions').doc(tokenDigest(token)).set({
    UserID: String(user.UserID),
    Email: String(user.Email || ''),
    FullName: String(user.FullName || ''),
    Username: String(user.Username || ''),
    Role: String(user.Role || 'Visitor'),
    expiresAt,
    createdAt: new Date().toISOString(),
    deviceInfo: String(request?.headers?.['user-agent'] || '').slice(0, 500)
  });
  return token;
}

async function resolveRequester(payload) {
  const token = String(payload?.sessionToken || '').trim();
  if (!token) {
    return { authenticated: false, userId: 'Public', email: '', fullName: '', role: 'Public' };
  }
  const ref = db().collection('Sessions').doc(tokenDigest(token));
  const snapshot = await ref.get();
  if (!snapshot.exists) {
    return { authenticated: false, userId: 'Public', email: '', fullName: '', role: 'Public' };
  }
  const session = snapshot.data();
  if (Date.now() > Number(session.expiresAt)) {
    await ref.delete();
    return { authenticated: false, userId: 'Public', email: '', fullName: '', role: 'Public' };
  }
  if (session.Role === 'Guest') {
    const attendance = await db().collection('Visitor_Attendance').doc(String(session.UserID)).get();
    if (!attendance.exists) {
      await ref.delete();
      return { authenticated: false, userId: 'Public', email: '', fullName: '', role: 'Public' };
    }
    return {
      authenticated: true,
      userId: session.UserID,
      email: session.Email,
      fullName: session.FullName,
      role: 'Guest'
    };
  }
  const userSnapshot = await db().collection('Users').doc(String(session.UserID)).get();
  if (!userSnapshot.exists || String(userSnapshot.data().Status || '').toLowerCase() !== 'active') {
    await ref.delete();
    return { authenticated: false, userId: 'Public', email: '', fullName: '', role: 'Public' };
  }
  const user = userSnapshot.data();
  const currentRole = String(user.Role || 'Visitor');
  if (session.Role !== currentRole) await ref.update({ Role: currentRole });
  return {
    authenticated: true,
    userId: session.UserID,
    email: user.Email || session.Email,
    fullName: user.FullName || session.FullName,
    role: currentRole
  };
}

async function restoreSession(payload) {
  const requester = await resolveRequester(payload);
  if (!requester.authenticated) return { status: 'success', authenticated: false, user: null };
  const snapshot = await db().collection('Users').doc(String(requester.userId)).get();
  return {
    status: 'success',
    authenticated: true,
    user: sanitizeUser(snapshot.data())
  };
}

async function logout(payload, requester) {
  const token = String(payload?.sessionToken || '').trim();
  if (token) await db().collection('Sessions').doc(tokenDigest(token)).delete();
  if (requester?.authenticated) {
    await writeSystemLog(requester.userId, 'SESSION_LOGOUT', 'Session', '', null, 'Sesi pengguna telah diakhiri');
  }
  return { status: 'success', message: 'Sesi berhasil diakhiri.' };
}

async function recordAttendance(data, request, emailConfig) {
  const fullName = String(data.fullName || '').trim();
  const age = String(data.age || '').trim();
  const email = normalizeEmail(data.email);
  if (!fullName || !age || !isValidEmail(email)) {
    throw new Error('Nama lengkap, umur, dan email valid wajib diisi.');
  }
  const { ref } = await getVerifiedOtp(email);
  const id = createId('ATT');
  const record = {
    AttendanceID: id,
    Timestamp: new Date().toISOString(),
    FullName: fullName,
    Age: age,
    Email: email,
    BrowserInfo: String(data.browserInfo || request?.headers?.['user-agent'] || '').slice(0, 500),
    LocationIP: String(data.locationIP || '').slice(0, 100)
  };
  await db().collection('Visitor_Attendance').doc(id).set(record);
  const guestSessionToken = makeSessionToken();
  await db().collection('Sessions').doc(tokenDigest(guestSessionToken)).set({
    UserID: id,
    Email: email,
    FullName: fullName,
    Role: 'Guest',
    expiresAt: Date.now() + APP_CONFIG.sessionExpirySeconds * 1000,
    createdAt: new Date().toISOString()
  });
  await ref.delete();
  await writeSystemLog(email, 'ATTENDANCE_SUBMIT', 'Visitor_Attendance', id, null, `Buku tamu dicatat untuk ${fullName}`);
  try {
    await sendNoticeEmail(email, 'Selamat Datang!', `Terima kasih, ${fullName}. Kunjungan Anda telah tercatat.`, emailConfig);
  } catch (error) {
    console.error('Attendance confirmation email failed:', error);
  }
  return {
    status: 'success',
    message: `Absensi berhasil dicatat! Selamat datang, ${fullName}.`,
    UserID: id,
    guestSessionToken,
    data: record
  };
}

async function register(data, emailConfig) {
  const firstName = String(data.firstName || '').trim();
  const middleName = String(data.middleName || '').trim();
  const lastName = String(data.lastName || '').trim();
  const fullName = String(data.fullName || [firstName, middleName, lastName].filter(Boolean).join(' ')).trim();
  const username = String(data.username || '').trim().toLowerCase();
  const email = normalizeEmail(data.email);
  const password = String(data.password || '');
  const whatsapp = String(data.whatsapp || '').trim();

  if (!fullName || !username || !isValidEmail(email) || password.length < 8) {
    throw new Error('Nama, username, email valid, dan kata sandi minimal 8 karakter wajib diisi.');
  }
  const { ref: otpRef } = await getVerifiedOtp(email);
  await assertUniqueUserFields({ username, email, whatsapp });

  let submittedDescriptors;
  try {
    submittedDescriptors = typeof data.faceDescriptors === 'string'
      ? JSON.parse(data.faceDescriptors)
      : data.faceDescriptors;
  } catch {
    throw new Error('Data verifikasi wajah tidak valid. Rekam ulang wajah Anda.');
  }
  const faceDescriptors = Object.fromEntries(['front', 'right', 'left'].map(pose => [
    pose,
    parseFaceDescriptor(submittedDescriptors?.[pose])
  ]));
  if (Object.values(faceDescriptors).some(descriptor => !descriptor)) {
    throw new Error('Rekaman wajah depan, kanan, dan kiri wajib diverifikasi.');
  }
  const frontDescriptor = parseFaceDescriptor(data.faceDescriptor) || faceDescriptors.front;

  const userId = createId('USR');

  const user = {
    UserID: userId,
    FullName: fullName,
    FirstName: firstName,
    MiddleName: middleName,
    LastName: lastName,
    Username: username,
    BirthInfo: String(data.birthInfo || '').trim(),
    Company: String(data.company || '').trim(),
    CompanyAddress: String(data.companyAddress || '').trim(),
    Position: String(data.position || '').trim(),
    Email: email,
    WhatsApp: whatsapp,
    Password: hashPassword(password),
    FaceData: JSON.stringify(frontDescriptor),
    FaceDescriptors: JSON.stringify(faceDescriptors),
    Profile_Image_URL: '',
    Role: 'Visitor',
    DeviceInfo: String(data.deviceInfo || '').slice(0, 500),
    LocationIP: String(data.locationIP || '').slice(0, 100),
    GeoLocation: String(data.geoLocation || '').slice(0, 500),
    CreatedAt: new Date().toISOString(),
    Status: 'active'
  };
  await db().collection('Users').doc(userId).set(user);
  await otpRef.delete();
  await writeSystemLog(userId, 'USER_REGISTER', 'Users', userId, null, `Registrasi akun Visitor baru: ${username}`);
  try {
    await sendNoticeEmail(email, 'Pendaftaran Akun Berhasil', `Halo ${fullName}, akun Visitor Anda berhasil dibuat.`, emailConfig);
  } catch (error) {
    console.error('Registration confirmation email failed:', error);
  }
  return { status: 'success', message: 'Registrasi berhasil! Silakan login menggunakan akun Anda.' };
}

async function login(data, request) {
  const identifier = String(data.identifier || '').trim();
  const password = String(data.password || '');
  if (!identifier || !password) throw new Error('ID Login dan kata sandi wajib diisi.');
  const user = await findUserByIdentifier(identifier);
  if (!user) throw new Error('Akun tidak ditemukan. Periksa kembali Username, Email, atau No. WhatsApp.');
  if (String(user.Status || '').toLowerCase() !== 'active') throw new Error('Akun Anda sedang nonaktif atau ditangguhkan.');

  if (!verifyPassword(password, user.Password)) {
    await writeSystemLog(user.UserID, 'LOGIN_FAILED_PASSWORD', 'Users', user.UserID, null, 'Kata sandi salah saat percobaan login');
    throw new Error('Kata sandi salah.');
  }
  const inputDescriptor = data.faceDescriptor || data.loginFaceDescriptor;
  if (!inputDescriptor) throw new Error('Verifikasi wajah wajib dilakukan untuk login akun ini.');
  const faceResult = verifyFaceMatch(inputDescriptor, user.FaceData, user.FaceDescriptors);
  if (!faceResult.matched) throw new Error('Verifikasi wajah gagal. Wajah tidak cocok.');

  if (!String(user.Password || '').startsWith('scrypt$')) {
    user.Password = hashPassword(password);
    await db().collection('Users').doc(user.UserID).update({ Password: user.Password });
  }
  const sessionToken = await createSession(user, request);
  await writeSystemLog(user.UserID, 'USER_LOGIN', 'Users', user.UserID, null, `Login berhasil (${user.Role || 'Visitor'})`);
  return {
    status: 'success',
    message: `Login berhasil! Selamat datang, ${user.FullName || user.Username}.`,
    sessionToken,
    user: sanitizeUser(user)
  };
}

function matchesRecoveryIdentity(user, data) {
  if (data.fullName && String(user.FullName || '').trim().toLowerCase() !== String(data.fullName).trim().toLowerCase()) return false;
  if (data.birthInfo && String(user.BirthInfo || '').trim().toLowerCase() !== String(data.birthInfo).trim().toLowerCase()) return false;
  if (data.whatsapp && normalizePhone(user.WhatsApp) !== normalizePhone(data.whatsapp)) return false;
  return true;
}

async function validateRecovery(data) {
  const verifiedEmail = normalizeEmail(data.verifiedEmail || data.email);
  if (!isValidEmail(verifiedEmail)) throw new Error('Email yang diverifikasi tidak valid.');
  const { ref: otpRef } = await getVerifiedOtp(verifiedEmail);

  const recoveryType = String(data.recoveryType || '');
  const lookup = data.identifier || data.email || data.username || data.whatsapp;
  const user = await findUserByIdentifier(lookup);
  if (!user || !matchesRecoveryIdentity(user, data)) {
    throw new Error('Data akun tidak cocok dengan informasi pemulihan.');
  }
  if (['2', '5'].includes(recoveryType)) {
    const newEmail = normalizeEmail(data.newEmail);
    if (!isValidEmail(newEmail) || verifiedEmail !== newEmail) {
      throw new Error('Verifikasi OTP harus menggunakan email baru yang akan didaftarkan.');
    }
    await assertUniqueUserFields({ email: newEmail }, user.UserID);
  } else if (normalizeEmail(user.Email) !== verifiedEmail) {
    throw new Error('Verifikasi OTP harus menggunakan email yang terdaftar pada akun.');
  }
  if (data.faceDescriptor && (user.FaceData || user.FaceDescriptors)) {
    const faceResult = verifyFaceMatch(data.faceDescriptor, user.FaceData, user.FaceDescriptors);
    if (!faceResult.matched) throw new Error('Verifikasi wajah pemulihan gagal. Wajah tidak cocok.');
  }

  const recoveryToken = makeSessionToken();
  await db().collection('Recovery_Sessions').doc(tokenDigest(recoveryToken)).set({
    UserID: user.UserID,
    verifiedEmail,
    recoveryType,
    expiresAt: Date.now() + APP_CONFIG.recoveryExpirySeconds * 1000
  });
  await otpRef.delete();
  return {
    status: 'success',
    message: 'Identitas akun terverifikasi.',
    userId: user.UserID,
    recoveryToken,
    user: sanitizeUser(user)
  };
}

async function updateRecovery(data) {
  const token = String(data.recoveryToken || '').trim();
  if (!token) throw new Error('Sesi pemulihan tidak valid atau sudah kedaluwarsa.');
  const sessionRef = db().collection('Recovery_Sessions').doc(tokenDigest(token));
  const sessionSnapshot = await sessionRef.get();
  if (!sessionSnapshot.exists) throw new Error('Sesi pemulihan tidak valid atau sudah kedaluwarsa.');
  const session = sessionSnapshot.data();
  if (Date.now() > Number(session.expiresAt)) {
    await sessionRef.delete();
    throw new Error('Sesi pemulihan telah habis. Silakan ulangi proses verifikasi.');
  }

  const userRef = db().collection('Users').doc(String(session.UserID));
  const userSnapshot = await userRef.get();
  if (!userSnapshot.exists) throw new Error('Akun tidak ditemukan.');
  const user = userSnapshot.data();
  const updates = {};
  const nextUsername = data.username || data.newUsername;
  const nextEmail = data.email || data.newEmail;
  const nextWhatsapp = data.whatsapp || data.newWhatsapp;
  const nextPassword = data.password || data.newPassword;
  if (nextUsername) updates.Username = String(nextUsername).trim().toLowerCase();
  if (nextEmail) updates.Email = normalizeEmail(nextEmail);
  if (nextWhatsapp) updates.WhatsApp = String(nextWhatsapp).trim();
  if (nextPassword) {
    if (String(nextPassword).length < 8) throw new Error('Kata sandi minimal 8 karakter.');
    updates.Password = hashPassword(nextPassword);
  }
  if (updates.Email && updates.Email !== normalizeEmail(user.Email)) {
    if (updates.Email !== session.verifiedEmail) throw new Error('Email baru belum diverifikasi melalui OTP.');
  }
  await assertUniqueUserFields({
    username: updates.Username,
    email: updates.Email,
    whatsapp: updates.WhatsApp
  }, user.UserID);
  if (Object.keys(updates).length === 0) throw new Error('Tidak ada data pemulihan yang perlu diperbarui.');
  updates.UpdatedAt = new Date().toISOString();
  await userRef.update(updates);
  await sessionRef.delete();
  await writeSystemLog(user.UserID, 'RECOVERY_UPDATED', 'Users', user.UserID, null, 'Data pemulihan akun berhasil diperbarui');
  return { status: 'success', message: 'Data akun berhasil diperbarui. Silakan login kembali.' };
}

async function recover(data) {
  return validateRecovery(data);
}

module.exports = {
  sendOtp,
  verifyOtp,
  recordAttendance,
  register,
  login,
  logout,
  resolveRequester,
  restoreSession,
  validateRecovery,
  updateRecovery,
  recover
};
