async function loadFaceDetectionModel() {

  if (faceDetectionReady) {
    return true;
  }

  if (typeof faceapi === 'undefined') {

    console.error(
      'face-api.js belum tersedia.'
    );

    showToast(
      'Modul pemindaian wajah belum siap.',
      'error'
    );

    return false;
  }

  try {

    await faceapi.nets.tinyFaceDetector.loadFromUri(FACE_MODEL_URL);
    await faceapi.nets.faceLandmark68Net.loadFromUri(FACE_MODEL_URL);
    await faceapi.nets.faceRecognitionNet.loadFromUri(FACE_MODEL_URL);

    faceDetectionReady = true;

    console.log(
      'Face detection model berhasil dimuat.'
    );

    return true;

  } catch (error) {

    console.error(
      'Gagal memuat model face detection:',
      error
    );

    showToast(
      'Model pemindaian wajah gagal dimuat.',
      'error'
    );

    return false;
  }
}

const FACE_POSE_THRESHOLD = 0.14;
const FACE_DESCRIPTOR_MATCH_THRESHOLD = 0.6;

function estimateFacePose(detection) {
  const points = detection?.landmarks?.positions;
  if (!points || points.length < 48) return null;

  const averageX = indices => indices.reduce((sum, index) => sum + points[index].x, 0) / indices.length;
  const eyeCenter = (averageX([36, 37, 38, 39, 40, 41]) + averageX([42, 43, 44, 45, 46, 47])) / 2;
  const eyeDistance = Math.abs(averageX([42, 43, 44, 45, 46, 47]) - averageX([36, 37, 38, 39, 40, 41]));
  if (!eyeDistance) return null;

  const yawOffset = (points[30].x - eyeCenter) / eyeDistance;
  if (yawOffset < -FACE_POSE_THRESHOLD) return 'right';
  if (yawOffset > FACE_POSE_THRESHOLD) return 'left';
  return 'front';
}

function expectedFacePose(step) {
  return ({ 1: 'front', 2: 'right', 3: 'left' })[step] || null;
}

function faceDescriptorDistance(first, second) {
  if (!Array.isArray(first) || !Array.isArray(second) || first.length !== 128 || second.length !== 128) return Infinity;
  return Math.sqrt(first.reduce((sum, value, index) => sum + (value - second[index]) ** 2, 0));
}

function getRegistrationFullName() {
  const first = document.getElementById('reg-first-name')?.value.trim() || '';
  const middle = document.getElementById('reg-middle-name')?.value.trim() || '';
  const last = document.getElementById('reg-last-name')?.value.trim() || '';
  const fullName = [first, middle, last].filter(Boolean).join(' ');
  const legacyField = document.getElementById('reg-name');
  if (legacyField) legacyField.value = fullName;
  return fullName;
}

function isRegistrationNameComplete() {
  return Boolean(
    document.getElementById('reg-first-name')?.value.trim() &&
    document.getElementById('reg-last-name')?.value.trim()
  );
}

async function captureCompanyLocation() {
  const addressInput = document.getElementById('reg-company-address');
  const mapFrame = document.getElementById('company-location-map-frame');
  const mapContainer = document.getElementById('company-location-map');
  const mapLink = document.getElementById('company-location-map-link');
  const status = document.getElementById('company-location-status');
  const button = document.getElementById('btn-company-location');
  if (!addressInput || !mapFrame || !mapContainer || !mapLink || !status || !button) return;

  if (!navigator.geolocation) {
    status.textContent = 'Browser ini tidak mendukung akses lokasi. Anda dapat memasukkan koordinat secara manual.';
    return showToast('Lokasi otomatis tidak didukung browser ini.', 'warning');
  }

  button.disabled = true;
  status.textContent = 'Meminta izin lokasi perangkat...';

  try {
    const position = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 60000
      });
    });
    const latitude = position.coords.latitude;
    const longitude = position.coords.longitude;
    const coordinates = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
    const mapUrl = `https://www.google.com/maps?q=${latitude},${longitude}`;

    addressInput.value = coordinates;
    document.getElementById('reg-company-location-link').value = mapUrl;
    mapFrame.src = `https://maps.google.com/maps?q=${latitude},${longitude}&z=16&output=embed`;
    mapLink.href = mapUrl;
    mapContainer.classList.remove('hidden');
    status.textContent = 'Lokasi ditemukan. Periksa pin peta sebelum melanjutkan.';
  } catch (error) {
    const message = error.code === 1
      ? 'Izin lokasi ditolak. Aktifkan izin lokasi atau gunakan koordinat secara manual.'
      : error.code === 3
        ? 'Pencarian lokasi melewati batas waktu. Coba lagi.'
        : 'Lokasi belum berhasil ditemukan. Periksa GPS dan koneksi lalu coba lagi.';
    status.textContent = message;
    showToast(message, 'warning');
  } finally {
    button.disabled = false;
  }
}

/* ================================================================
   CAPTURE FACE
   FUNGSI GLOBAL - BISA DIPANGGIL AUTO CAPTURE DAN TOMBOL
   ================================================================ */
async function captureFace() {
  if (faceCaptureTransitioning) {
    return false;
  }

  const video =
    document.getElementById('face-camera');

  const canvas =
    document.getElementById('face-canvas');

  if (
    !video ||
    !canvas ||
    !video.videoWidth
  ) {
    showToast(
      'Kamera belum siap.',
      'warning'
    );
    return false;
  }

  const ctx =
    canvas.getContext('2d');

  if (!ctx) {
    showToast(
      'Canvas kamera tidak tersedia.',
      'error'
    );
    return false;
  }

  canvas.width =
    video.videoWidth;

  canvas.height =
    video.videoHeight;

  ctx.drawImage(
    video,
    0,
    0,
    canvas.width,
    canvas.height
  );

  const base64Data =
    canvas.toDataURL(
      'image/jpeg',
      0.6
    );

  /* --- EKSTRAKSI 128 TITIK WAJAH --- */
  let descriptorArr = [];
  let detectionResult = null;
  try {
    detectionResult = await faceapi.detectSingleFace(canvas, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.45 }))
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (detectionResult) {
      // Ubah Float32Array menjadi standar Array Javascript agar bisa di-JSON
      descriptorArr = Array.from(detectionResult.descriptor);
    } else {
      showToast('Wajah terlalu buram/gelap untuk diekstrak. Coba lagi.', 'warning');
      return false;
    }
  } catch (e) {
    console.error('Descriptor error:', e);
    showToast('Pemindaian wajah gagal. Periksa pencahayaan dan coba lagi.', 'error');
    return false;
  }

  if (currentFaceMode === 'register') {
    const expectedPose = expectedFacePose(faceCaptureStep);
    const detectedPose = estimateFacePose(detectionResult);
    if (detectedPose !== expectedPose) {
      const direction = expectedPose === 'front' ? 'depan' : expectedPose === 'right' ? 'kanan' : 'kiri';
      showToast(`Arah wajah belum cocok. Hadap ${direction} sesuai panduan kamera.`, 'warning');
      return false;
    }

    if (faceCaptureStep > 1) {
      const distance = faceDescriptorDistance(tempFaceData.descriptors?.front, descriptorArr);
      if (distance > FACE_DESCRIPTOR_MATCH_THRESHOLD) {
        showToast('Wajah tidak cukup cocok dengan foto depan. Pastikan orang dan pencahayaan sama.', 'error');
        return false;
      }
    }
  }
  /* --------------------------------- */

  const instr =
    document.getElementById(
      'face-instruction'
    );

  const counter =
    document.getElementById(
      'face-step-counter'
    );

  /* ==============================================================
     MODE DOCUMENT
     1 FOTO
     ============================================================== */
  if (currentFaceMode === 'document') {

    documentFaceDataUrl =
      base64Data;

    isFaceVerified = true;

    faceStableCount = 0;
    faceAutoCaptureRunning = false;

    if (faceDetectionTimer) {
      clearInterval(faceDetectionTimer);
      faceDetectionTimer = null;
    }

    closeFaceVerification();

    showToast(
      'Foto verifikasi berhasil diambil.',
      'success'
    );

    if (
      typeof openProtectedDocuments ===
      'function'
    ) {
      setTimeout(() => {
        openProtectedDocuments();
      }, 300);
    }

    return true;
  }

 /* ==============================================================
     MODE REGISTER (BUG 4 FIXED: Penambahan Jeda 2.5 Detik)
     3 FOTO: DEPAN -> KANAN -> KIRI
     ============================================================== */
  if (currentFaceMode === 'register') {

    /* FOTO DEPAN */
    if (faceCaptureStep === 1) {
      tempFaceData.front = base64Data;
      tempFaceData.descriptor = descriptorArr; // Simpan 128 titik
      tempFaceData.descriptors = { front: descriptorArr };
      faceCaptureStep = 2;
      faceStableCount = 0;
      faceAutoCaptureRunning = true; // Block kamera sementara
      faceCaptureTransitioning = true;

      if (instr) instr.innerText = 'Bagus! Tahan... Sekarang perlahan tengok KANAN.';
      if (counter) counter.innerText = '1/3 ✓';

      setTimeout(() => {
        faceCaptureTransitioning = false;
        faceAutoCaptureRunning = false; // Buka kembali kamera
        if (currentFaceMode === 'register' && faceCaptureStep === 2 && videoStream) {
          startAutomaticFaceDetection();
        }
      }, 2500); // Waktu jeda 2.5 detik
      return true;
    }

    /* FOTO KANAN */
    if (faceCaptureStep === 2) {
      tempFaceData.right = base64Data;
      tempFaceData.descriptors.right = descriptorArr;
      faceCaptureStep = 3;
      faceStableCount = 0;
      faceAutoCaptureRunning = true; // Block kamera sementara
      faceCaptureTransitioning = true;

      if (instr) instr.innerText = 'Bagus! Tahan... Sekarang perlahan tengok KIRI.';
      if (counter) counter.innerText = '2/3 ✓';

      setTimeout(() => {
        faceCaptureTransitioning = false;
        faceAutoCaptureRunning = false; // Buka kembali kamera
        if (currentFaceMode === 'register' && faceCaptureStep === 3 && videoStream) {
          startAutomaticFaceDetection();
        }
      }, 2500); // Waktu jeda 2.5 detik
      return true;
    }

    /* FOTO KIRI */
    if (faceCaptureStep === 3) {
      tempFaceData.left = base64Data;
      tempFaceData.descriptors.left = descriptorArr;
      isFaceVerified = true;
      faceStableCount = 0;
      faceAutoCaptureRunning = false;

      if (faceDetectionTimer) {
        clearInterval(faceDetectionTimer);
        faceDetectionTimer = null;
      }
      
      document.getElementById('reg-face-status')?.classList.remove('hidden');
      document.getElementById('btn-reg-face')?.classList.add('hidden');

      if (instr) instr.innerText = '3 foto wajah berhasil diambil.';
      if (counter) counter.innerText = '3/3 ✓';

      closeFaceVerification();
      checkPasswordMatch();
      showToast('Tiga pose terdeteksi dan cocok dengan foto wajah yang sama.', 'success');
      return true;
    }
    return false;
  }

  /* ==============================================================
     MODE LOGIN / RECOVERY
     1 FOTO
     ============================================================== */

  tempFaceData.front =
    base64Data;
  tempFaceData.descriptor = descriptorArr; // Simpan 128 titik

  isFaceVerified = true;

  faceStableCount = 0;
  faceAutoCaptureRunning = false;

  if (faceDetectionTimer) {
    clearInterval(faceDetectionTimer);
    faceDetectionTimer = null;
  }

  closeFaceVerification();

  if (currentFaceMode === 'login') {

    const loginStatus =
      document.getElementById(
        'login-face-status'
      );

    if (loginStatus) {
      loginStatus.classList.remove(
        'hidden'
      );
    }

    const loginButton =
      document.getElementById(
        'btn-login-face'
      );

    if (loginButton) {
      loginButton.classList.add(
        'hidden'
      );
    }

    showToast(
      'Foto wajah login berhasil diambil.',
      'success'
    );

  } else if (
    currentFaceMode === 'recovery'
  ) {

    const recStatus =
      document.getElementById(
        'rec-face-status'
      );

    if (recStatus) {
      recStatus.classList.remove(
        'hidden'
      );
    }

    const recButton =
      document.getElementById(
        'btn-rec-face'
      );

    if (recButton) {
      recButton.classList.add(
        'hidden'
      );
    }

    showToast(
      'Foto wajah recovery berhasil diambil.',
      'success'
    );

  } else {

    showToast(
      'Foto wajah berhasil diambil.',
      'success'
    );
  }

  return true;
}

/* ================================================================
   AUTO DETECT WAJAH + AUTO CAPTURE
   ================================================================ */
function startAutomaticFaceDetection() {

  if (
    faceDetectionTimer
  ) {
    clearInterval(
      faceDetectionTimer
    );

    faceDetectionTimer = null;
  }

  faceStableCount = 0;
  faceAutoCaptureRunning = false;

  const video =
    document.getElementById(
      'face-camera'
    );

  const instruction =
    document.getElementById(
      'face-instruction'
    );

  if (!video) {
    return;
  }

  if (
    !faceDetectionReady ||
    typeof faceapi === 'undefined'
  ) {
    console.warn(
      'Face detection belum siap.'
    );
    return;
  }

  faceDetectionTimer =
    setInterval(async () => {

      if (
        faceAutoCaptureRunning
      ) {
        return;
      }

      if (
        !faceDetectionReady ||
        video.readyState < 2 ||
        !video.videoWidth ||
        !video.videoHeight
      ) {
        return;
      }

      try {

        const detection =
          await faceapi.detectSingleFace(
            video,
            new faceapi
              .TinyFaceDetectorOptions({
                inputSize: 320,
                scoreThreshold: 0.45
              })
          ).withFaceLandmarks();

        if (detection) {
          if (currentFaceMode === 'register') {
            const expected = expectedFacePose(faceCaptureStep);
            const detected = estimateFacePose(detection);
            if (detected !== expected) {
              faceStableCount = 0;
              if (instruction) {
                const direction = expected === 'front' ? 'depan' : expected === 'right' ? 'kanan' : 'kiri';
                instruction.innerText = `Arah belum sesuai. Hadap ${direction} sampai terdeteksi.`;
              }
              return;
            }
          }

          faceStableCount++;

          if (instruction) {

            if (
              currentFaceMode === 'register'
            ) {

              if (
                faceCaptureStep === 1
              ) {
                instruction.innerText =
                  'Wajah terdeteksi — tahan posisi DEPAN...';

              } else if (
                faceCaptureStep === 2
              ) {
                instruction.innerText =
                  'Wajah terdeteksi — tahan posisi KANAN...';

              } else if (
                faceCaptureStep === 3
              ) {
                instruction.innerText =
                  'Wajah terdeteksi — tahan posisi KIRI...';
              }

            } else {

              instruction.innerText =
                'Wajah terdeteksi — tahan posisi...';
            }
          }

          /*
           * 8 deteksi stabil.
           * Interval 250ms => sekitar 2 detik.
           */
          if (
            faceStableCount >= 8
          ) {

            faceAutoCaptureRunning =
              true;

            if (instruction) {
              instruction.innerText =
                'Wajah terdeteksi — mengambil foto...';
            }

            clearInterval(
              faceDetectionTimer
            );

            faceDetectionTimer = null;

            setTimeout(async () => { // Tambahkan async
              const modal = document.getElementById('face-verification-modal');
              if (!videoStream || !modal || modal.classList.contains('hidden')) {
                faceAutoCaptureRunning = false;
                return;
              }

              if (
                typeof captureFace ===
                'function'
              ) {

                const success =
                  await captureFace(); // Tambahkan await

                if (!success) {

                  faceAutoCaptureRunning =
                    false;

                  faceStableCount = 0;

                  if (
                    currentFaceMode ===
                      'register' &&
                    faceCaptureStep <= 3 &&
                    videoStream
                  ) {
                    startAutomaticFaceDetection();
                  }
                }
              }

            }, 500);
          }

        } else {

          faceStableCount = 0;

          if (instruction) {

            if (
              currentFaceMode ===
                'register'
            ) {

              if (
                faceCaptureStep === 1
              ) {
                instruction.innerText =
                  'Hadap DEPAN dan posisikan wajah di tengah kamera.';

              } else if (
                faceCaptureStep === 2
              ) {
                instruction.innerText =
                  'Tengok sedikit ke KANAN.';

              } else if (
                faceCaptureStep === 3
              ) {
                instruction.innerText =
                  'Tengok sedikit ke KIRI.';
              }

            } else {

              instruction.innerText =
                'Posisikan wajah di depan kamera';
            }
          }
        }

      } catch (error) {

        console.warn(
          'Face detection error:',
          error
        );
      }

    }, 250);
}

/* ================================================================
   REQUEST OTP
   ================================================================ */
function readAttendanceForm() {
  const value = id => document.getElementById(id)?.value.trim() || '';
  const firstName = value('att-first-name');
  const middleName = value('att-middle-name');
  const lastName = value('att-last-name');
  return {
    firstName,
    middleName,
    lastName,
    fullName: [firstName, middleName, lastName].filter(Boolean).join(' '),
    age: value('att-age'),
    gender: value('att-gender'),
    email: value('att-email'),
    code: value('att-code')
  };
}

function showAttendanceMissingFields(form, includeCode = false) {
  const missing = [];
  if (!form.firstName) missing.push('Nama Depan');
  if (!form.middleName) missing.push('Nama Tengah');
  if (!form.lastName) missing.push('Nama Belakang');
  if (!form.age) missing.push('Umur');
  if (!form.gender) missing.push('Jenis Kelamin');
  if (!form.email) missing.push('Alamat Email');
  if (includeCode && !form.code) missing.push('Kode Verifikasi');
  if (!missing.length) return false;
  showToast(`Kolom yang belum diisi: ${missing.join(', ')}.`, 'warning');
  return true;
}

async function requestEmailOTP() {
  const form = readAttendanceForm();
  const { fullName: name, age, gender, email } = form;
  if (showAttendanceMissingFields(form)) return;

  const parsedAge = Number(age);
  if (!Number.isFinite(parsedAge) || parsedAge < 1 || parsedAge > 150) {
    showToast("Masukkan umur yang valid (1-150).", "warning");
    return;
  }

  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
      email
    )
  ) {
    showToast(
      "Format alamat email tidak valid.",
      "warning"
    );
    return;
  }

  const btn =
    document.getElementById(
      'btn-send-code'
    );

  btn.innerText =
    "Mengirim...";

  btn.disabled = true;

  toggleLoader(true);

  try {

    const res =
      await apiCall(
        'POST',
        {
          action: 'sendOTP',
          data: {
            email: email,
            fullName: name
          }
        }
      );

    if (
      res &&
      res.status === 'success'
    ) {

      document
        .getElementById(
          'verify-box'
        )
        .classList.remove(
          'hidden'
        );

      document
        .getElementById(
          'att-code'
        ).value = '';

      startOTPCountdown(
        Number(
          res.expiresAt ||
          (
            Date.now() +
            (
              (
                res.expiresInSeconds ||
                180
              ) * 1000
            )
          )
        )
      );

      btn.innerText =
        "Kode Terkirim";

      showToast(
        res.message ||
        'Kode verifikasi berhasil dikirim.',
        "success"
      );

      document
        .getElementById(
          'att-code'
        )
        .focus();

    } else {

      btn.disabled = false;

      btn.innerText =
        "Kirim Kode";

      showToast(
        (
          res &&
          res.message
        ) ||
        "Gagal mengirim kode verifikasi.",
        "error"
      );
    }

  } catch(e) {

    btn.disabled = false;

    btn.innerText =
      "Kirim Kode";

    showToast(
      e.message || "Koneksi bermasalah saat mengirim kode verifikasi.",
      "error"
    );

  } finally {

    toggleLoader(false);
  }
}

/* ================================================================
   OTP COUNTDOWN
   ================================================================ */
function startOTPCountdown(
  serverExpiresAt
) {

  if (otpTimerInterval) {
    clearInterval(
      otpTimerInterval
    );
  }

  otpExpiresAt =
    Number(serverExpiresAt);

  const display =
    document.getElementById(
      'otp-timer-display'
    );

  const btn =
    document.getElementById(
      'btn-send-code'
    );

  if (
    !display ||
    !Number.isFinite(
      otpExpiresAt
    )
  ) {
    return;
  }

  display.className =
    "text-[10px] font-black text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md";

  const tick = () => {

    const remainingSeconds =
      Math.max(
        0,
        Math.ceil(
          (
            otpExpiresAt -
            Date.now()
          ) / 1000
        )
      );

    if (
      remainingSeconds <= 0
    ) {

      clearInterval(
        otpTimerInterval
      );

      otpTimerInterval =
        null;

      display.textContent =
        "EXPIRED";

      display.className =
        "text-[10px] font-black text-rose-600 bg-rose-100 px-2 py-0.5 rounded-md";

      if (btn) {

        btn.disabled = false;

        btn.innerText =
          "Kirim Kode";
      }

      return;
    }

    const mins =
      Math.floor(
        remainingSeconds / 60
      );

    const secs =
      remainingSeconds % 60;

    display.textContent =
      `${mins
        .toString()
        .padStart(2,'0')}:${secs
        .toString()
        .padStart(2,'0')}`;
  };

  tick();

  otpTimerInterval =
    setInterval(
      tick,
      1000
    );
}

/* ================================================================
   SUBMIT ABSENSI
   ================================================================ */
function setGuestSession(fullName, email, attendanceResult = {}) {
  const attendanceData = attendanceResult?.data && !Array.isArray(attendanceResult.data)
    ? attendanceResult.data
    : {};
  currentGuest = {
    UserID: String(attendanceData.UserID || attendanceData.id || attendanceResult.UserID || attendanceResult.id || email).trim(),
    FullName: String(fullName || '').trim(),
    Email: String(email || '').trim(),
    Role: 'Visitor',
    sessionToken: String(attendanceResult.guestSessionToken || '')
  };

  try {
    sessionStorage.setItem(GUEST_SESSION_KEY, JSON.stringify(currentGuest));
  } catch (error) {
    console.warn('Sesi tamu tidak dapat disimpan di browser.', error);
  }
}

async function submitAttendance() {
  const form = readAttendanceForm();
  const { fullName: name, age, gender, email, code } = form;
  if (showAttendanceMissingFields(form, true)) return;

  const parsedAge = Number(age);
  if (!Number.isFinite(parsedAge) || parsedAge < 1 || parsedAge > 150) {
    showToast("Masukkan umur yang valid (1-150).", "warning");
    return;
  }

  if (
    !code ||
    !/^\d{4}$/.test(code)
  ) {
    showToast(
      "Silakan isi 4 digit kode verifikasi email Anda!",
      "warning"
    );
    return;
  }

  const submitBtn =
    document.querySelector(
      '#guest-form-card button[onclick="submitAttendance()"]'
    );

  if (submitBtn) {
    submitBtn.disabled = true;
  }

  const loader =
    document.getElementById(
      'attendance-loader'
    );

  if (loader) {
    loader.classList.remove(
      'hidden'
    );
  }

  try {

    const verify =
      await apiCall(
        'POST',
        {
          action: 'verifyOTP',
          data: {
            email: email,
            code: code
          }
        }
      );

    if (
      !verify ||
      verify.status !== 'success'
    ) {

      showToast(
        (
          verify &&
          verify.message
        ) ||
        'Kode verifikasi salah.',
        'error'
      );

      return;
    }

    const browserInfo =
      getCleanBrowserInfo();

    const automaticLocation = typeof getPublicAutoLocation === 'function'
      ? await getPublicAutoLocation()
      : {};

    let locationIP =
      "Jaringan Lokal/Indonesia";

    try {
      const ipData = await fetchJsonWithTimeout('https://api.ipify.org?format=json', 3000);
      if (ipData && ipData.ip) {
        locationIP = ipData.ip;
      }
    } catch(e) {}

    const attendance =
      await apiCall(
        'POST',
        {
          action: 'attendance',
          data: {
            fullName: name,
            age: age,
            gender: gender,
            email: email,
            browserInfo: browserInfo,
            locationIP: locationIP,
            country: automaticLocation.Country || '',
            city: automaticLocation.City || ''
          }
        }
      );

    if (
      !attendance ||
      attendance.status !== 'success'
    ) {

      showToast(
        (
          attendance &&
          attendance.message
        ) ||
        'Absensi gagal disimpan.',
        'error'
      );

      return;
    }

    invalidateCache('Visitor_Attendance');
    invalidateCache('System_Logs');

    if (otpTimerInterval) {
      clearInterval(
        otpTimerInterval
      );
    }

    otpTimerInterval = null;
    otpExpiresAt = null;

    document
      .getElementById(
        'att-code'
      ).value = '';

    document
      .getElementById(
        'verify-box'
      )
      .classList.add(
        'hidden'
      );

    const sendOtpBtn = document.getElementById('btn-send-code');
    if (sendOtpBtn) {
      sendOtpBtn.disabled = false;
      sendOtpBtn.innerText = 'Kirim OTP';
    }

    setGuestSession(name, email, attendance);

    navigateTo(
      'public',
      'home',
      true
    );

    showToast(
      attendance.message ||
      "Absensi berhasil dicatat! Selamat datang.",
      "success"
    );

  } catch(e) {

    showToast(
      e.message || "Koneksi bermasalah saat memverifikasi atau menyimpan absensi.",
      "error"
    );

  } finally {

    const loader =
      document.getElementById(
        'attendance-loader'
      );

    if (loader) {
      loader.classList.add(
        'hidden'
      );
    }

    if (submitBtn) {
      submitBtn.disabled = false;
    }
  }
}

/* ================================================================
   VISITOR DASHBOARD TABS
   ================================================================ */
