let videoStream = null;

let currentFaceMode = '';
// 'login', 'register', 'recovery', 'document'

let faceCaptureStep = 1;

let tempFaceData = {
  front: '',
  right: '',
  left: '',
  descriptor: [],
  descriptors: {}
};

let isFaceVerified =
  false;

let documentFaceDataUrl =
  '';

let verifiedRecoveryUserId =
  '';

/* ================================================================
   TOGGLE PASSWORD
   ================================================================ */
function togglePassword(
  inputId,
  btnEl
) {

  const input =
    document.getElementById(
      inputId
    );

  const icon =
    btnEl.querySelector(
      'i'
    );

  if (
    input.type ===
    "password"
  ) {

    input.type =
      "text";

    icon.classList.remove(
      'fa-eye'
    );

    icon.classList.add(
      'fa-eye-slash',
      'text-blue-600'
    );

  } else {

    input.type =
      "password";

    icon.classList.remove(
      'fa-eye-slash',
      'text-blue-600'
    );

    icon.classList.add(
      'fa-eye'
    );
  }
}

/* ================================================================
   PASSWORD VALIDATION
   ================================================================ */
let isPasswordStrong =
  false;

let isPasswordMatch =
  false;

function checkPasswordStrength() {

  const pw =
    document.getElementById(
      'reg-password'
    ).value;

  const bar1 =
    document.getElementById(
      'pw-bar-1'
    );

  const bar2 =
    document.getElementById(
      'pw-bar-2'
    );

  const bar3 =
    document.getElementById(
      'pw-bar-3'
    );

  const text =
    document.getElementById(
      'pw-status-text'
    );

  bar1.className =
    'h-full w-1/3 transition-all';

  bar2.className =
    'h-full w-1/3 transition-all';

  bar3.className =
    'h-full w-1/3 transition-all';

  const hasUpper =
    /[A-Z]/.test(pw);

  const hasLower =
    /[a-z]/.test(pw);

  const hasNum =
    /\d/.test(pw);

  const hasSym =
    /[\W_]/.test(pw);

  const isLong =
    pw.length >= 8;

  let strength = 0;

  if (isLong) {
    strength++;
  }

  if (
    hasUpper &&
    hasLower
  ) {
    strength++;
  }

  if (
    hasNum &&
    hasSym
  ) {
    strength++;
  }

  isPasswordStrong =
    false;

  if (pw.length === 0) {

    text.innerText =
      "Belum Diisi";

    text.className =
      "text-[10px] font-bold mt-1 text-slate-500";

  } else if (
    strength === 1 ||
    !isLong
  ) {

    bar1.classList.add(
      'pw-weak'
    );

    text.innerText =
      "Lemah (Belum Memenuhi Syarat)";

    text.className =
      "text-[10px] font-bold mt-1 text-rose-500";

  } else if (
    strength === 2
  ) {

    bar1.classList.add(
      'pw-medium'
    );

    bar2.classList.add(
      'pw-medium'
    );

    text.innerText =
      "Sedang (Gunakan Simbol/Angka)";

    text.className =
      "text-[10px] font-bold mt-1 text-yellow-500";

  } else if (
    strength === 3 &&
    isLong
  ) {

    bar1.classList.add(
      'pw-strong'
    );

    bar2.classList.add(
      'pw-strong'
    );

    bar3.classList.add(
      'pw-strong'
    );

    text.innerText =
      "Kuat (Memenuhi Syarat)";

    text.className =
      "text-[10px] font-bold mt-1 text-emerald-600";

    isPasswordStrong =
      true;
  }

  checkPasswordMatch();
}

function checkPasswordMatch() {

  const pw =
    document.getElementById(
      'reg-password'
    ).value;

  const pw2 =
    document.getElementById(
      'reg-password-confirm'
    ).value;

  const btnSubmit =
    document.getElementById(
      'btn-submit-reg'
    );

  isPasswordMatch =
    (
      pw === pw2 &&
      pw.length > 0
    );

  if (
    isPasswordStrong &&
    isPasswordMatch &&
    isFaceVerified
  ) {

    btnSubmit.disabled =
      false;

    btnSubmit.classList.remove(
      'opacity-50',
      'cursor-not-allowed'
    );

  } else {

    btnSubmit.disabled =
      true;

    btnSubmit.classList.add(
      'opacity-50',
      'cursor-not-allowed'
    );
  }
}

/* ================================================================
   START FACE CAMERA
   ================================================================ */
async function startFaceCamera(
  mode
) {

  currentFaceMode =
    mode;

  faceCaptureStep =
    1;

  isFaceVerified =
    false;
  verifiedRecoveryUserId = '';

  documentFaceDataUrl =
    '';

  if (
    mode === 'register'
  ) {

    tempFaceData = {
      front: '',
      right: '',
      left: '',
      descriptor: [],
      descriptors: {}
    };
  }

  if (faceDetectionTimer) {

    clearInterval(
      faceDetectionTimer
    );

    faceDetectionTimer =
      null;
  }

  faceStableCount =
    0;

  faceAutoCaptureRunning =
    false;
  faceCaptureTransitioning = false;

  const modal =
    document.getElementById(
      'face-verification-modal'
    );

  const video =
    document.getElementById(
      'face-camera'
    );

  const captureBtn =
    document.getElementById(
      'face-capture-btn'
    );

  const instr =
    document.getElementById(
      'face-instruction'
    );

  if (
    !modal ||
    !video ||
    !captureBtn
  ) {

    showToast(
      'Komponen kamera tidak ditemukan.',
      'error'
    );

    return;
  }

  /* ==============================================================
     RESET UI
     ============================================================== */

  modal.classList.remove(
    'hidden'
  );

  video.classList.remove(
    'hidden'
  );

  captureBtn.classList.remove(
    'hidden'
  );

  captureBtn.disabled =
    false;

  captureBtn.innerHTML =
    '<i class="fas fa-camera mr-2"></i>Ambil Foto (<span id="face-step-counter">1/1</span>)';

  const counter =
    document.getElementById(
      'face-step-counter'
    );

  /* ==============================================================
     INSTRUKSI MODE
     ============================================================== */

  if (
    mode === 'register'
  ) {

    if (instr) {
      instr.innerText =
        'Hadap DEPAN';
    }

    if (counter) {
      counter.innerText =
        '1/3';
    }

  } else if (
    mode === 'document'
  ) {

    if (instr) {
      instr.innerText =
        'Posisikan wajah di depan kamera';
    }

    if (counter) {
      counter.innerText =
        '1/1';
    }

  } else if (
    mode === 'recovery'
  ) {

    if (instr) {
      instr.innerText =
        'Posisikan wajah di depan kamera';
    }

    if (counter) {
      counter.innerText =
        '1/1';
    }

  } else if (
    mode === 'login'
  ) {

    if (instr) {
      instr.innerText =
        'Posisikan wajah di depan kamera';
    }

    if (counter) {
      counter.innerText =
        '1/1';
    }

  } else {

    if (instr) {
      instr.innerText =
        'Posisikan wajah di depan kamera';
    }

    if (counter) {
      counter.innerText =
        '1/1';
    }
  }

  /* ==============================================================
     HENTIKAN STREAM KAMERA LAMA
     ============================================================== */

  if (videoStream) {

    videoStream
      .getTracks()
      .forEach(
        track => {

          try {
            track.stop();
          } catch(e) {}

        }
      );

    videoStream =
      null;
  }

  video.srcObject =
    null;

  /* ==============================================================
     CEK SUPPORT
     ============================================================== */

  if (
    !navigator.mediaDevices ||
    !navigator.mediaDevices.getUserMedia
  ) {

    modal.classList.add(
      'hidden'
    );

    showToast(
      'Browser ini tidak mendukung akses kamera.',
      'error'
    );

    return;
  }

  /* ==============================================================
     BUKA KAMERA
     ============================================================== */

  try {

    videoStream =
      await navigator.mediaDevices
        .getUserMedia({
          video: {
            facingMode: {
              ideal: 'user'
            },
            width: {
              ideal: 1280
            },
            height: {
              ideal: 720
            }
          },
          audio: false
        });

    if (modal.classList.contains('hidden')) {
      videoStream.getTracks().forEach(track => { try { track.stop(); } catch (e) {} });
      videoStream = null;
      return;
    }

    video.srcObject =
      videoStream;

    /* ============================================================
       TUNGGU VIDEO SIAP
       ============================================================ */

    await new Promise(
      resolve => {

        if (
          video.readyState >= 2 &&
          video.videoWidth > 0
        ) {

          resolve();
          return;
        }

        const onReady =
          () => {

            video.removeEventListener(
              'loadedmetadata',
              onReady
            );

            resolve();
          };

        video.addEventListener(
          'loadedmetadata',
          onReady,
          {
            once: true
          }
        );
      }
    );

    /* ============================================================
       PLAY VIDEO
       ============================================================ */

    try {

      await video.play();

    } catch (playError) {

      console.warn(
        'Video play warning:',
        playError
      );
    }

    /* ============================================================
       LOAD MODEL
       ============================================================ */

    const modelReady =
      await loadFaceDetectionModel();

    if (!modelReady || modal.classList.contains('hidden')) {

      if (videoStream) {

        videoStream
          .getTracks()
          .forEach(
            track => {

              try {
                track.stop();
              } catch(e) {}

            }
          );

        videoStream =
          null;
      }

      video.srcObject =
        null;

      modal.classList.add(
        'hidden'
      );

      return;
    }

    /* ============================================================
       START AUTO DETECTION
       ============================================================ */

    startAutomaticFaceDetection();

    captureBtn.disabled =
      false;

    if (instr) {

      if (
        mode === 'register'
      ) {

        instr.innerText =
          'Hadap DEPAN';

      } else {

        instr.innerText =
          'Posisikan wajah di depan kamera';
      }
    }

  } catch (err) {

    console.error(
      'Camera error:',
      err
    );

    if (videoStream) {

      videoStream
        .getTracks()
        .forEach(
          track => {

            try {
              track.stop();
            } catch(e) {}

          }
        );

      videoStream =
        null;
    }

    video.srcObject =
      null;

    modal.classList.add(
      'hidden'
    );

    let message =
      'Gagal mengakses kamera.';

    if (
      err &&
      err.name ===
        'NotAllowedError'
    ) {

      message =
        'Akses kamera ditolak. Izinkan kamera pada browser kemudian coba lagi.';

    } else if (
      err &&
      err.name ===
        'NotFoundError'
    ) {

      message =
        'Kamera tidak ditemukan pada perangkat.';

    } else if (
      err &&
      err.name ===
        'NotReadableError'
    ) {

      message =
        'Kamera sedang digunakan aplikasi lain.';

    } else if (
      err &&
      err.name ===
        'SecurityError'
    ) {

      message =
        'Browser memblokir akses kamera karena alasan keamanan.';
    }

    showToast(
      message,
      'warning'
    );
  }
}

/* ================================================================
   CLOSE FACE CAMERA
   ================================================================ */
function closeFaceVerification() {

  if (
    faceDetectionTimer
  ) {

    clearInterval(
      faceDetectionTimer
    );

    faceDetectionTimer =
      null;
  }

  faceStableCount =
    0;

  faceAutoCaptureRunning =
    false;
  faceCaptureTransitioning = false;

  const modal =
    document.getElementById(
      'face-verification-modal'
    );

  if (modal) {

    modal.classList.add(
      'hidden'
    );
  }

  const video =
    document.getElementById(
      'face-camera'
    );

  if (video) {

    try {
      video.pause();
    } catch(e) {}

    video.srcObject =
      null;
  }

  if (videoStream) {

    videoStream
      .getTracks()
      .forEach(
        track => {

          try {
            track.stop();
          } catch(e) {}

        }
      );

    videoStream =
      null;
  }
}

/* ================================================================
   DEVICE INFO & GEOLOCATION (BUG 1 FIXED - OTOMATIS)
   ================================================================ */
async function getDeviceAndLocation() {
  let deviceInfo = navigator.userAgent;
  let ip = "Tidak terdeteksi";
  let geo = "Lokasi otomatis tidak terdeteksi";

  try {
    // Menggunakan IP API untuk mendeteksi lokasi otomatis tanpa izin GPS
    const data = await fetchJsonWithTimeout('https://ipapi.co/json/', 3000);
    if(data.ip) ip = data.ip;
    if(data.city) geo = `${data.city}, ${data.region}, ${data.country_name}`;
  } catch(e) {
    // Fallback jika ipapi.co gagal
    try {
      const data2 = await fetchJsonWithTimeout('https://api.ipify.org?format=json', 3000);
      if (data2.ip) ip = data2.ip;
      geo = "Jaringan Lokal/Indonesia";
    } catch(err) {}
  }

  return new Promise(resolve => {
    resolve({ deviceInfo, ip, geo });
  });
}

/* ================================================================
   REGISTER OTP
   ================================================================ */
async function sendRegisterOTP() {

  const email =
    document.getElementById(
      'reg-email'
    ).value.trim();

  const name = getRegistrationFullName();

  if (!isRegistrationNameComplete() || !email) {

    return showToast(
      "Isi nama depan, nama belakang, dan email terlebih dahulu!",
      "warning"
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return showToast('Format alamat email tidak valid.', 'warning');
  }

  toggleLoader(true);

  try {

    const json =
      await apiCall(
        'POST',
        {
          action: 'sendOTP',
          data: {
            email:
              email,
            fullName:
              name
          }
        }
      );

    if (
      json.status ===
      'success'
    ) {

      document
        .getElementById(
          'reg-otp-box'
        )
        .classList.remove(
          'hidden'
        );

      showToast(
        "OTP terkirim ke Email Anda!",
        "success"
      );

    } else {

      showToast(
        json.message,
        "error"
      );
    }

  } catch(e) {

    showToast(
      e.message || 'Gagal mengirim OTP ke email.',
      "error"
    );

  } finally {

    toggleLoader(false);
  }
}

/* ================================================================
   REGISTER
   ================================================================ */
async function handleRegister() {

  if (
    !isPasswordStrong ||
    !isPasswordMatch ||
    !isFaceVerified
  ) {
    return;
  }

  if (!isRegistrationNameComplete()) {
    return showToast('Nama depan dan nama belakang wajib diisi.', 'warning');
  }

  const fullName = getRegistrationFullName();
  const descriptors = tempFaceData.descriptors || {};
  if ([descriptors.front, descriptors.right, descriptors.left].some(value => !Array.isArray(value) || value.length !== 128)) {
    return showToast('Rekam ulang wajah depan, kanan, dan kiri sampai ketiganya terverifikasi.', 'warning');
  }

  const otp =
    document.getElementById(
      'reg-otp'
    ).value.trim();

  const email =
    document.getElementById(
      'reg-email'
    ).value.trim();

  if (
    !otp ||
    otp.length !== 4
  ) {

    return showToast(
      "Masukkan 4 digit OTP!",
      "warning"
    );
  }

  toggleLoader(true);

  try {

    const otpJson =
      await apiCall(
        'POST',
        {
          action:
            'verifyOTP',

          data: {
            email,
            code:
              otp
          }
        }
      );

    if (
      otpJson.status !==
      'success'
    ) {

      return showToast(
        otpJson.message,
        "error"
      );
    }

    const meta =
      await getDeviceAndLocation();

    const payload = {
      action: 'register',
      data: {
        fullName,
        firstName: document.getElementById('reg-first-name').value.trim(),
        middleName: document.getElementById('reg-middle-name').value.trim(),
        lastName: document.getElementById('reg-last-name').value.trim(),
        username: document.getElementById('reg-username').value,
        birthInfo: document.getElementById('reg-birth').value,
        company: document.getElementById('reg-company').value,
        companyAddress: document.getElementById('reg-company-location-link').value || document.getElementById('reg-company-address').value,
        position: document.getElementById('reg-position').value,
        email: email,
        whatsapp: document.getElementById('reg-wa').value,
        password: document.getElementById('reg-password').value,
        faceFront: tempFaceData.front,
        faceRight: tempFaceData.right,
        faceLeft: tempFaceData.left,
        faceDescriptor: JSON.stringify(tempFaceData.descriptor || []),
        faceDescriptors: JSON.stringify(descriptors),
        
        deviceInfo: meta.deviceInfo,
        locationIP: meta.ip,
        geoLocation: meta.geo,
        role: 'Visitor'
      }
    };

    const json =
      await apiCall(
        'POST',
        payload
      );

    if (
      json.status ===
      'success'
    ) {

      invalidateCache('Users');
      invalidateCache('System_Logs');

      showToast(
        "Registrasi Berhasil! Silakan Login.",
        "success"
      );

      resetAuthForms();
      showAuthPanel(
        'login'
      );

    } else {

      showToast(
        json.message,
        "error"
      );
    }

  } catch(e) {

    showToast(
      e.message || "Gagal terhubung ke layanan akun.",
      "error"
    );

  } finally {

    toggleLoader(false);
  }
}

/* ================================================================
   LOGIN (LANGSUNG KE HOME/STATISTIK JIKA ADMIN)
   ================================================================ */
async function handleLogin() {
  const identifier = document.getElementById('login-identifier')?.value || document.getElementById('login-email')?.value;
  const password = document.getElementById('login-password')?.value;
  const normalizedIdentifier = normalizeLoginIdentifier(identifier);

  if (!normalizedIdentifier || !password) {
    return showToast("Isi semua data login!", "warning");
  }

  if (!isFaceVerified || !tempFaceData.front) {
    return showToast("Verifikasi wajah wajib dilakukan untuk Login!", "warning");
  }

  if (!Array.isArray(tempFaceData.descriptor) || tempFaceData.descriptor.length !== 128) {
    return showToast('Descriptor wajah tidak valid. Tutup kamera lalu verifikasi ulang.', 'warning');
  }

  toggleLoader(true);
  try {
    const json = await apiCall('POST', {
      action: 'login',
      data: {
        identifier: normalizedIdentifier,
        password,
        faceVerified: isFaceVerified,
        loginFacePhoto: tempFaceData.front,
        loginFaceDescriptor: JSON.stringify(tempFaceData.descriptor || []),
        deviceInfo: navigator.userAgent
      }
    });

    if (json?.status === 'success' && json.user) {
      currentUser = json.user;
      adminAuthPreviewOpen = false;
      authSessionToken = json.sessionToken || json.session || json.token || '';
      if (authSessionToken) {
        sessionStorage.setItem('zexraps_auth_session', authSessionToken);
        sessionStorage.setItem('zexraps_auth_user_id', String(json.user.UserID || ''));
      } else {
        sessionStorage.removeItem('zexraps_auth_session');
        sessionStorage.removeItem('zexraps_auth_user_id');
      }
      resetAuthForms();
      showToast("Login Berhasil! Selamat datang.", "success");
      
      if (pendingProtectedDocumentsAccess) {
        pendingProtectedDocumentsAccess = false;
        navigateTo('public', 'documents', true);
      } else if (pendingContentAction) {
        completePendingContentAction(pendingContentAction);
      } else if (pendingPublicProfileAccess && currentUser.Role !== 'SuperAdmin') {
        pendingPublicProfileAccess = false;
        navigateTo('public', 'profile', true);
      } else if (currentUser.Role === 'SuperAdmin') {
        pendingPublicProfileAccess = false;
        initAdminBottomNav();
        switchView('admin');
        
        // FITUR BARU: Paksa Admin langsung melihat Dashboard Utama (Statistik) saat baru masuk
        setTimeout(() => {
            if (typeof renderAdminDashboardStats === 'function') renderAdminDashboardStats();
        }, 100);

      } else {
        switchView('public');
      }
    } else if (json?.status === 'success') {
      showToast('Server tidak mengirimkan data akun. Silakan coba lagi.', 'error');
    } else {
      showToast(json?.message || 'Login gagal. Periksa data akun dan coba lagi.', "error");
    }
  } catch (error) {
    console.error('Login error:', error);
    showToast(error.message || 'Gagal terhubung ke server. Periksa koneksi Anda.', "error");
  } finally {
    toggleLoader(false);
  }
}

/* ================================================================
   LOGOUT (KEMBALI KE DASHBOARD PUBLIK)
   ================================================================ */
function handleLogout(redirectToPublic = true) {
  const token = authSessionToken;
  if (token) {
    apiCall({ action: 'logout', sessionToken: token }).catch(error => {
      console.error('Gagal mengakhiri sesi Apps Script di server:', error);
    });
  }
  authSessionToken = '';
  sessionStorage.removeItem('zexraps_auth_session');
  sessionStorage.removeItem('zexraps_auth_user_id');
  currentUser = null;
  pendingContentAction = null;
  memoryCache = {};
  isFaceVerified = false;
  tempFaceData = { front: '', right: '', left: '', descriptor: [], descriptors: {} };
  
  showToast("Sesi berhasil diakhiri.", "info");
  
  if (redirectToPublic) {
    // LOGIKA BARU: Otomatis kembali ke Dashboard Publik, BUKAN buku tamu
    navigateTo('public', 'home', true);
  }
}

/* ================================================================
   RECOVERY
   ================================================================ */
function openRecoveryPanel() {
  const panel = document.getElementById('auth-recovery');
  if (!panel) return;
  panel.classList.remove('hidden');
  changeRecoveryForm();
}

function closeRecoveryPanel() {
  document.getElementById('auth-recovery')?.classList.add('hidden');
  isFaceVerified = false;
  tempFaceData = { front: '', right: '', left: '', descriptor: [], descriptors: {} };
  verifiedRecoveryUserId = '';
  recoverySessionToken = '';
}

function changeRecoveryForm() {

  const type =
    document.getElementById(
      'recovery-type'
    ).value;

  const container =
    document.getElementById(
      'recovery-dynamic-form'
    );

  container.innerHTML =
    '';

  container.classList.remove(
    'hidden'
  );

  document
    .getElementById(
      'recovery-new-data-form'
    )
    .classList.add(
      'hidden'
    );

  isFaceVerified =
    false;

  let html =
    '';

  const createInput =
    (
      id,
      label,
      type,
      placeholder
    ) =>
      `<div>

        <label class="block text-xs font-bold text-slate-700">
          ${label}
        </label>

        <input
          id="${id}"
          type="${type}"
          placeholder="${placeholder}"
          ${type === 'tel' ? 'inputmode="tel" autocomplete="tel"' : ''}
          required
          class="mt-1 w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-500"
        >

      </div>`;

  const otpVerificationHtml =
    `
      <div class="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 p-4">
        <label for="recovery-otp" class="block text-xs font-extrabold text-slate-700 mb-2">Kode verifikasi email</label>
        <div class="flex flex-col sm:flex-row gap-2">
          <input id="recovery-otp" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="4" placeholder="4 digit OTP" class="min-w-0 flex-1 p-3 bg-white border border-slate-200 rounded-lg text-sm text-center font-black tracking-[0.3em] outline-none focus:border-blue-500">
          <button type="button" onclick="sendRecoveryOTP()" class="shrink-0 px-4 py-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold"><i class="fas fa-envelope mr-2"></i>Kirim OTP</button>
        </div>
        <p id="recovery-otp-status" class="mt-2 text-[11px] leading-relaxed text-slate-500" aria-live="polite">Kirim kode ke email terdaftar untuk melanjutkan.</p>
      </div>
      <button
        type="button"
        onclick="submitRecoveryCheck()"
        class="w-full bg-blue-600 hover:bg-blue-700 text-white font-extrabold py-3.5 rounded-xl text-sm mt-3 shadow-md"
      >
        Verifikasi dan Lanjutkan
      </button>
    `;

  if (
    type === '1'
  ) {

    html +=
      createInput(
        'rec-email',
        'Email Terdaftar',
        'email',
        'nama@email.com'
      ) +

      createInput(
        'rec-wa',
        'Nomor WhatsApp',
        'tel',
        '08xxxxx'
      ) +

      createInput(
        'rec-password',
        'Password Akun',
        'password',
        '••••••••'
      );

  } else if (
    type === '2'
  ) {

    html +=
      createInput(
        'rec-email',
        'Email Terdaftar',
        'email',
        'nama@email.com'
      ) +

      createInput(
        'rec-wa',
        'Nomor WhatsApp Terdaftar',
        'tel',
        '08xxxxx'
      ) +

      createInput(
        'rec-password',
        'Password Akun',
        'password',
        '••••••••'
      ) +

      createInput(
        'rec-new-email',
        'Masukkan Email Baru Anda',
        'email',
        'emailbaru@domain.com'
      );

  } else if (
    type === '3'
  ) {

    html +=
      createInput(
        'rec-email',
        'Email Terdaftar',
        'email',
        'nama@email.com'
      ) +

      createInput(
        'rec-password',
        'Password Akun',
        'password',
        '••••••••'
      );

  } else if (
    type === '4'
  ) {

    html +=
      createInput(
        'rec-email',
        'Email Terdaftar',
        'email',
        'nama@email.com'
      ) +

      createInput(
        'rec-wa',
        'Nomor WhatsApp',
        'tel',
        '08xxxxx'
      );

  } else if (
    type === '5'
  ) {

    html +=
      createInput(
        'rec-fullname',
        'Nama Lengkap (Sesuai KTP)',
        'text',
        'Nama Anda'
      ) +

      createInput(
        'rec-birth',
        'Tempat & Tgl Lahir',
        'text',
        'Sesuai data pendaftaran'
      ) +

      createInput(
        'rec-new-email',
        'Email Baru yang Aktif',
        'email',
        'emailbaru@domain.com'
      );
  }

  container.innerHTML =
    html +
    otpVerificationHtml;
}

function normalizeLoginIdentifier(value) {
  const identifier = String(value || '').trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) return identifier.toLowerCase();
  if (/^[+\d\s().-]+$/.test(identifier)) return identifier.replace(/[\s().-]/g, '');
  return identifier.toLowerCase();
}

function getRecoveryOTPEmail() {
  const type = document.getElementById('recovery-type')?.value;
  const inputId = type === '2' || type === '5' ? 'rec-new-email' : 'rec-email';
  return document.getElementById(inputId)?.value.trim() || '';
}

async function sendRecoveryOTP() {
  const email = getRecoveryOTPEmail();
  const status = document.getElementById('recovery-otp-status');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    if (status) status.textContent = 'Masukkan email dengan format yang valid.';
    return showToast('Masukkan email pemulihan terlebih dahulu.', 'warning');
  }

  const fullName = document.getElementById('rec-fullname')?.value.trim() || 'Pengguna';
  toggleLoader(true);
  try {
    const result = await apiCall('POST', { action: 'sendOTP', data: { email, fullName } });
    if (result?.status !== 'success') {
      const message = result?.message || 'Kode verifikasi gagal dikirim.';
      if (status) status.textContent = message;
      return showToast(message, 'error');
    }
    if (status) status.textContent = result.message || 'Kode dikirim. Periksa inbox dan folder spam.';
    showToast(result.message || 'Kode verifikasi dikirim ke email.', 'success');
  } catch (error) {
    if (status) status.textContent = 'Koneksi bermasalah. Periksa internet lalu coba lagi.';
    showToast(error.message || 'Gagal mengirim kode verifikasi.', 'error');
  } finally {
    toggleLoader(false);
  }
}

async function submitRecoveryCheck() {

  const type =
    document.getElementById(
      'recovery-type'
    ).value;

  const code = document.getElementById('recovery-otp')?.value.trim() || '';
  if (!/^\d{4}$/.test(code)) {
    return showToast('Masukkan kode OTP 4 digit yang dikirim ke email.', 'warning');
  }

  const requiredField = [...document.querySelectorAll('#recovery-dynamic-form input[required]')]
    .find(input => !input.value.trim());
  if (requiredField) {
    requiredField.focus();
    return showToast('Lengkapi semua data pemulihan yang diminta.', 'warning');
  }

  const data = {
    recoveryType:
      type
  };

  if (
    document.getElementById(
      'rec-email'
    )
  ) {

    data.email =
      document.getElementById(
        'rec-email'
      ).value;
  }

  if (
    document.getElementById(
      'rec-wa'
    )
  ) {

    data.whatsapp =
      document.getElementById(
        'rec-wa'
      ).value;
  }

  if (
    document.getElementById(
      'rec-password'
    )
  ) {

    data.password =
      document.getElementById(
        'rec-password'
      ).value;
  }

  if (
    document.getElementById(
      'rec-fullname'
    )
  ) {

    data.fullName =
      document.getElementById(
        'rec-fullname'
      ).value;
  }

  if (
    document.getElementById(
      'rec-birth'
    )
  ) {

    data.birthInfo =
      document.getElementById(
        'rec-birth'
      ).value;
  }

  const newEmail = document.getElementById('rec-new-email')?.value.trim();
  if (newEmail) data.newEmail = newEmail;
  const otpEmail = getRecoveryOTPEmail();
  data.email = data.email || otpEmail;

  toggleLoader(true);

  try {

    const otpResult = await apiCall('POST', {
      action: 'verifyOTP',
      data: { email: otpEmail, code }
    });
    if (otpResult?.status !== 'success') {
      showToast(otpResult?.message || 'Kode OTP salah atau sudah kedaluwarsa.', 'error');
      return;
    }

    const json =
      await apiCall(
        'POST',
        {
          action:
            'validateRecovery',
          data: {
            ...data,
            verifiedEmail: otpEmail
          }
        }
      );

    if (json?.status === 'success' && json.userId) {

      verifiedRecoveryUserId =
        json.userId;
      recoverySessionToken = json.recoveryToken || json.resetToken || json.token || '';

      showToast(
        "Data Valid! Silakan buat data baru.",
        "success"
      );

      document
        .getElementById(
          'recovery-dynamic-form'
        )
        .classList.add(
          'hidden'
        );

      const newInputs =
        document.getElementById(
          'recovery-new-inputs'
        );

      newInputs.innerHTML =
        '';

        const createInput =
        (
          id,
          label,
          type
        ) =>
          `<div>

            <label class="text-[11px] font-bold text-slate-700 block mb-1">
              ${label}
            </label>

            <input
              id="${id}"
              type="${type}"
              required
              class="w-full p-3 border border-emerald-300 rounded-xl text-sm outline-none"
            >

          </div>`;

      if (
        type === '1'
      ) {

        newInputs.innerHTML =
          createInput(
            'upd-username',
            'Buat Username Baru',
            'text'
          );

      }

      if (
        type === '2'
      ) {

        newInputs.innerHTML =
          createInput(
            'upd-email',
            'Konfirmasi Email Baru',
            'email'
          );

        document.getElementById(
          'upd-email'
        ).value =
          document.getElementById(
            'rec-new-email'
          ).value;
      }

      if (
        type === '3'
      ) {

        newInputs.innerHTML =
          createInput(
            'upd-wa',
            'Nomor WhatsApp Baru',
            'tel'
          );
      }

      if (
        type === '4'
      ) {

        newInputs.innerHTML =
          createInput(
            'upd-password',
            'Buat Password Baru',
            'password'
          );
      }

      if (
        type === '5'
      ) {

        newInputs.innerHTML =
          createInput(
            'upd-username',
            'Username Baru',
            'text'
          ) +

          createInput(
            'upd-email',
            'Email Baru',
            'email'
          ) +

          createInput(
            'upd-wa',
            'WhatsApp Baru',
            'tel'
          ) +

          createInput(
            'upd-password',
            'Password Baru',
            'password'
          );

        document.getElementById(
          'upd-email'
        ).value =
          document.getElementById(
            'rec-new-email'
          ).value;
      }

      document
        .getElementById(
          'recovery-new-data-form'
        )
        .classList.remove(
          'hidden'
        );

    } else {

      showToast(
        json?.message || 'Data pemulihan tidak dapat diverifikasi.',
        "error"
      );
    }

  } catch(e) {

    showToast(
      e.message || 'Gagal memverifikasi data pemulihan.',
      "error"
    );

  } finally {

    toggleLoader(false);
  }
}

async function submitNewRecoveryData() {

  if (!verifiedRecoveryUserId) {
    return showToast('Verifikasi identitas belum selesai.', 'error');
  }

  const missingField = [...document.querySelectorAll('#recovery-new-inputs input[required]')]
    .find(input => !input.value.trim());
  if (missingField) {
    missingField.focus();
    return showToast('Lengkapi semua data pemulihan baru.', 'warning');
  }

  const newPassword = document.getElementById('upd-password')?.value;
  if (newPassword && (
    newPassword.length < 8 ||
    !/[A-Z]/.test(newPassword) ||
    !/[a-z]/.test(newPassword) ||
    !/\d/.test(newPassword) ||
    !/[\W_]/.test(newPassword)
  )) {
    return showToast('Password baru wajib 8 karakter dan memuat huruf besar, huruf kecil, angka, serta simbol.', 'warning');
  }

  const updateData = {
    id: verifiedRecoveryUserId,
    userId: verifiedRecoveryUserId
  };

  if (recoverySessionToken) updateData.recoveryToken = recoverySessionToken;

  if (
    document.getElementById(
      'upd-username'
    )
  ) {

    updateData.newUsername =
      document.getElementById(
        'upd-username'
      ).value;
  }

  if (
    document.getElementById(
      'upd-email'
    )
  ) {

    updateData.newEmail =
      document.getElementById(
        'upd-email'
      ).value;
  }

  if (
    document.getElementById(
      'upd-wa'
    )
  ) {

    updateData.newWhatsapp =
      document.getElementById(
        'upd-wa'
      ).value;
  }

  if (
    document.getElementById(
      'upd-password'
    )
  ) {

    updateData.newPassword =
      document.getElementById(
        'upd-password'
      ).value;
  }

  toggleLoader(true);

  try {

    const json =
      await apiCall(
        'POST',
        {
          action:
            'updateRecoveryData',
          data:
            updateData
        }
      );

    if (
      json.status ===
      'success'
    ) {

      showToast(
        json.message,
        "success"
      );

      closeRecoveryPanel();

      showAuthPanel(
        'login'
      );

    } else {

      showToast(
        json.message,
        "error"
      );
    }

  } catch(e) {

    showToast(
      e.message || "Error penyimpanan data",
      "error"
    );

  } finally {

    toggleLoader(false);
  }
}

/* ================================================================
   PROTECTED DOCUMENTS
   ================================================================ */
function requestPublicProfileLogin() {
  pendingPublicProfileAccess = true;
  pendingProtectedDocumentsAccess = false;
  pendingContentAction = null;
  switchView('login');
}

function requestProtectedDocuments() {

  if (!currentUser) {
    pendingProtectedDocumentsAccess = true;
    pendingPublicProfileAccess = false;
    pendingContentAction = null;
    switchView(
      'login'
    );

    return;
  }

  startFaceCamera(
    'document'
  );
}

async function confirmFaceVerification() {

  if (!documentFaceDataUrl) {

    return showToast(
      'Ambil foto terlebih dahulu.',
      'warning'
    );
  }

  closeFaceVerification();

  await openProtectedDocuments();
}

async function openProtectedDocuments() {

  if (!currentUser) {
    pendingProtectedDocumentsAccess = true;
    switchView('login');
    return;
  }

  const container =
    document.getElementById(
      'public-documents-content'
    );

  if (!container) {
    return;
  }

  const res =
    await getCachedData(
      'Documents',
      true
    );

  const rows =
    (res.data || [])
    .filter(isRecordPublished)
    .filter(
      x =>
        /cv|curriculum|lamaran|surat lamaran|resume|resume kerja/i
          .test(
            String(
              x.Title || ''
            ) +
            ' ' +
            String(
              x.Description || ''
            )
          )
    );

  if (!rows.length) {

    showToast(
      'CV atau Lamaran Kerja belum tersedia.',
      'info'
    );

    return;
  }

  container.className = 'space-y-6';
  container.innerHTML =
    `<div class="bg-white p-7 rounded-3xl border shadow-sm">

      <div class="flex items-center gap-3 mb-5">

        <div class="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
          <i class="fas fa-user-shield"></i>
        </div>

        <div>

          <h2 class="font-black text-xl text-slate-900">
            Dokumen Terverifikasi
          </h2>

          <p class="text-xs text-slate-500">
            Akses diberikan setelah konfirmasi selfie.
          </p>

        </div>

      </div>

      <div class="grid sm:grid-cols-2 gap-4">

        ${
          rows
            .map(
              x => {

                const u =
                  safeUrl(
                    x.File_URL
                  );

                return `
                  <article class="p-5 bg-slate-50 rounded-2xl border">

                    <div class="font-black">
                      ${escapeHtml(
                        safeText(
                          x.Title,
                          'Dokumen'
                        )
                      )}
                    </div>

                    <p class="text-xs text-slate-500 mt-2">
                      ${escapeHtml(
                        safeText(
                          x.Description
                        )
                      )}
                    </p>

                    ${
                      u
                        ? `<a
                            href="${escapeHtml(u)}"
                            target="_blank"
                            rel="noopener"
                            onclick="logProtectedAccess(${inlineJsArg(safeText(x.Title))})"
                            class="inline-flex mt-4 bg-slate-900 text-white px-4 py-2 rounded-xl text-xs font-bold"
                          >
                            Buka Dokumen
                          </a>`
                        : ''
                    }

                  </article>
                `;
              }
            )
            .join('')
        }

      </div>

    </div>`;
}

async function logProtectedAccess(
  title
) {

  try {

    await apiCall(
      'POST',
      {
        action:
          'logActivity',

        user:
          currentUser?.UserID ||
          currentUser?.Email ||
          'Visitor',

        data: {
          action:
            'PROTECTED_DOCUMENT_ACCESS',

          description:
            'Akses ' +
            title
        }
      }
    );

  } catch(e) {}
}

/* ================================================================
   PUSAT PANDUAN (HELP CENTER) - INTERNASIONAL
   ================================================================ */
