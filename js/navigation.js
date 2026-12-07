function openModalInput(row = null) {
  if (!memoryCache[activeModule]) { showToast('Data modul belum siap.', 'warning'); return; }
  
  editingRow = row;
  editingId = row ? row[memoryCache[activeModule].headers[0]] : null;
  const headers = memoryCache[activeModule].headers.slice(1);
  
  document.getElementById('modal-title').innerText = (row ? 'Edit: ' : 'Tambah: ') + activeModule.replace(/_/g, ' ');
  document.getElementById('modal-subtitle').innerText = row ? 'Data tersimpan otomatis ke Spreadsheet.' : 'Tambahkan data baru ke dalam sistem.';
  
  const body = document.getElementById('modal-body');
  body.innerHTML = '';

  if (['Gallery', 'Blog'].includes(activeModule) && !headers.some(header => /video/i.test(header))) {
    body.innerHTML = `<div class="md:col-span-2 rounded-2xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-800"><p class="font-bold"><i class="fas fa-video mr-2"></i>Aktifkan kolom Video_URL</p><p class="mt-1 text-xs leading-relaxed">Tambahkan header <b>Video_URL</b> pada sheet ${escapeHtml(activeModule)} agar tautan video bisa disimpan terpisah dari gambar. File video diunggah ke Drive/hosting; spreadsheet hanya menyimpan URL.</p></div>`;
  }

  headers.forEach(col => {
    const safeCol = escapeHtml(col);
    const label = escapeHtml(col.replace(/_/g, ' '));
    
    // Deteksi tipe kolom untuk menentukan input konten atau media.
    const isVideo = /video|movie|clip/i.test(col);
    const isImage = !isVideo && /image|cover|thumbnail|pic|logo|favicon|foto|avatar/i.test(col);
    const isFile = !isVideo && /file|document|pdf|cv|berkas|arsip|link/i.test(col);
    const isMedia = isVideo || isImage || isFile;
    const long = /Description|Content|JSON|Value|About|Message|Subtitle/i.test(col);

    const v = row && row[col] != null ? String(row[col]) : '';
    const safe = escapeHtml(v);
    const safeImgSrc = escapeHtml(isImage ? safeImageUrl(v) : safeUrl(v));
    const span = isMedia || long ? 'md:col-span-2' : 'col-span-1';

    if (isVideo) {
       body.innerHTML += `<div class="${span} bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
         <label class="font-black text-slate-800 text-sm mb-3 flex items-center gap-2"><i class="fas fa-video text-violet-600"></i> Video URL: ${label}</label>
         <p class="text-xs text-slate-500 leading-relaxed mb-4">Simpan video pada layanan hosting pilihan Anda, lalu tempel tautan publiknya di sini.</p>
         <input type="text" id="inp-${safeCol}" value="${safe}" oninput="autoConvertDriveLink(this)" placeholder="Tempel URL publik video (YouTube, Vimeo, atau MP4)" class="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:border-violet-500 focus:bg-white outline-none transition-all">
       </div>`;
    } else if (isMedia) {
       // Tampilan Khusus Input Gambar / File / Link
       const bgIcon = isImage ? 'fa-image text-blue-500/10' : 'fa-folder-open text-emerald-500/10';
       const titleIcon = isImage ? 'fa-camera text-blue-500' : 'fa-link text-emerald-500';
       const titleText = isImage ? 'Gambar / Link' : 'Dokumen / Link';
       
       let previewHtml = isImage 
           ? `<img id="prev-${safeCol}" src="${safeImgSrc}" class="${v && safeImgSrc ? '' : 'hidden'} h-32 w-48 object-cover rounded-xl border-4 border-white shadow-md mt-4">` 
           : `<div id="prev-${safeCol}" class="${v ? '' : 'hidden'} mt-4 p-4 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs font-bold flex items-center gap-3"><i class="fas fa-check-circle text-xl"></i> Link Terdeteksi & Tersimpan</div>`;

       body.innerHTML += 
         `<div class="${span} bg-white p-6 rounded-3xl border border-slate-200 shadow-sm relative overflow-hidden group hover:border-blue-300 transition-colors">
           <div class="absolute -bottom-4 -right-4 pointer-events-none transition-transform group-hover:scale-110"><i class="fas ${bgIcon} text-8xl"></i></div>
           
           <label class="font-black text-slate-800 text-sm mb-4 flex items-center gap-2 relative z-10"><i class="fas ${titleIcon}"></i> ${titleText}: ${label}</label>
           
           <div class="flex flex-col gap-4 relative z-10">
             
             <div class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
               <i class="fas fa-circle-info mr-1"></i> Unggah file dinonaktifkan agar tetap memakai layanan gratis. Tempel URL publik file pada kolom di bawah.
             </div>
             
             <!-- Kolom tautan publik -->
             <div class="w-full">
                 <input type="text" id="inp-${safeCol}" value="${safe}" oninput="autoConvertDriveLink(this)" placeholder="https://..." class="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-50 outline-none transition-all">
                 ${isImage ? '<p class="mt-2 text-[11px] leading-relaxed text-slate-500">Untuk video, gunakan kolom <b>Video_URL</b> dan tempel tautan publik dari layanan hosting.</p>' : ''}
             </div>
           </div>
           
           <div class="relative z-10">${previewHtml}</div>
         </div>`;
    } else if (col === 'Guestbook_Status') {
         const s = v || 'Open';
         body.innerHTML += `<div class="${span}"><label class="block font-black text-slate-800 text-sm mb-2">Kendali Buku Tamu</label><select id="inp-${safeCol}" class="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 focus:border-blue-500 outline-none transition-all"><option value="Open" ${s==='Open'?'selected':''}>🟢 Buka (Beroperasi)</option><option value="Close" ${s==='Close'?'selected':''}>🔴 Tutup (Mode Pemeliharaan)</option></select></div>`;
    } else if (long) {
         body.innerHTML += `<div class="${span}"><label class="block font-black text-slate-800 text-sm mb-2">${label}</label><textarea id="inp-${safeCol}" rows="5" class="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-700 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-50 transition-all custom-scrollbar">${safe}</textarea></div>`;
    } else {
         body.innerHTML += `<div class="${span}"><label class="block font-black text-slate-800 text-sm mb-2">${label}</label><input type="text" id="inp-${safeCol}" value="${safe}" class="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-700 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-50 transition-all"></div>`;
    }
  });
  
  document.getElementById('modal-form').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

/* ================================================================
   LOGIKA PEMROSESAN GAMBAR, FILE, DAN LINK OTOMATIS
   ================================================================ */
function autoConvertDriveLink(inputEl) {
    let url = inputEl.value;
    
    // Pertahankan dukungan tautan Drive lama saat konten spreadsheet dimigrasikan.
    const driveRegex = /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/;
    const match = url.match(driveRegex);
    
    if (match && match[1]) {
        inputEl.value = `https://drive.google.com/uc?export=view&id=${match[1]}`;
        showToast("Tautan Drive lama dikonversi ke format pratinjau.", "info");
    }

    const prevEl = document.getElementById(inputEl.id.replace('inp-', 'prev-'));
    if (prevEl) {
        const previewUrl = prevEl.tagName === 'IMG' ? safeImageUrl(inputEl.value) : safeUrl(inputEl.value);
        if (prevEl.tagName === 'IMG') {
            if (previewUrl) {
                prevEl.src = previewUrl;
                prevEl.classList.remove('hidden');
            } else {
                prevEl.removeAttribute('src');
                prevEl.classList.add('hidden');
            }
        } else {
            prevEl.classList.toggle('hidden', !String(inputEl.value || '').trim());
        }
    }
}

function closeModalForm() {

  document
    .getElementById(
      'modal-form'
    )
    .classList.add(
      'hidden'
    );

  document.body.style.overflow =
    '';

  editingId = null;
  editingRow = null;
}

/* ================================================================
   SUBMIT DATA (TAMBAH/EDIT KE FIRESTORE)
   ================================================================ */
async function refreshWebsiteAfterAdminChange(sheetName) {
  const publicSections = {
    Home: 'home',
    Portfolio: 'portfolio',
    Career_Timeline: 'career',
    Documents: 'documents',
    Gallery: 'gallery',
    Blog: 'blog',
    Contact: 'contact'
  };

  if (sheetName === 'Web_Branding') {
    const branding = await getCachedData('Web_Branding', true);
    applyWebBranding(branding.data || []);
  }

  if (publicSections[sheetName]) {
    await renderPublicContent(false, publicSections[sheetName]);
  }

  if (['Home', 'Contact', 'Dynamic_Menu', 'Web_Branding'].includes(sheetName)) {
    await renderDynamicFooter();
  }

  if (sheetName === 'Dynamic_Menu') await renderDynamicMenu();
  if (sheetName === 'Banners') {
    await getCachedData('Banners', true);
    renderPublicBanners();
  }
  if (sheetName === 'Popups') {
    await getCachedData('Popups', true);
    renderPublicPopup();
  }
  if (sheetName === 'Bantuan' && !document.getElementById('help-modal')?.classList.contains('hidden')) {
    await openHelpCenter();
  }

  if (['Visitor_Attendance', 'Users'].includes(sheetName)) {
    if (currentPublicSection === 'home' && document.getElementById('view-public')?.classList.contains('hidden') === false) {
      await refreshPublicHomeStats(true);
    }
    if (activeModule === 'admin-dash') {
      await renderAdminDashboardStats();
    }
  }
}

async function submitData() {
  if (!memoryCache[activeModule]) return showToast('Modul belum siap.', 'warning');
  const moduleName = activeModule;
  const headers = memoryCache[moduleName].headers.slice(1);
  const data = {};
  headers.forEach(c => {
    const el = document.getElementById('inp-' + c);
    data[c] = el ? el.value : '';
  });
  const payload = {
    action: editingId ? 'update' : 'insert',
    sheet: moduleName,
    user: currentUser ? currentUser.UserID : 'System',
    data: data
  };
  if (editingId) payload.data.id = editingId;
  toggleLoader(true);
  try {
    const r = await apiCall('POST', payload);
    if (r.status === 'success') {
      closeModalForm();
      showToast(r.message || 'Data berhasil disimpan!', 'success');
      invalidateCache(moduleName);
      try {
        if (activeModule === moduleName) await loadAdminModule(moduleName, true);
        await refreshWebsiteAfterAdminChange(moduleName);
      } catch (refreshError) {
        console.warn(`Data ${moduleName} tersimpan, tetapi tampilan belum tersinkron:`, refreshError);
      }
    } else {
      showToast(r.message || 'Gagal menyimpan data.', 'error');
    }
  } catch (error) {
    showToast(error.message || 'Gagal menyimpan data.', 'error');
  } finally {
    toggleLoader(false);
  }
}


/* ================================================================
   NAVIGATION
   ================================================================ */
function navigateTo(
  view,
  section = null,
  push = true
) {

  if (
    push &&
    !isNavigatingHistory
  ) {
    history.pushState(
      {
        view,
        section
      },
      '',
      ''
    );
  }

  renderView(
    view,
    section
  );
}

/* ================================================================
   RENDER VIEW (BERSIH DARI BLOKIR)
   ================================================================ */
function renderView(view, section) {
  if (typeof trackPublicPageTransition === 'function') trackPublicPageTransition(view, section);
  if (view === 'visitor') {
      view = 'public';
      section = section || 'home';
  }
  if (view === 'public' && String(section || '').toLowerCase() === 'career') {
      section = 'portfolio';
  }

  // Matikan sinkronisasi chat saat pindah halaman agar tidak memberatkan web
  if (typeof chatSyncTimer !== 'undefined' && chatSyncTimer) {
      clearInterval(chatSyncTimer);
      chatSyncTimer = null;
  }

  ['attendance', 'public', 'login', 'visitor', 'admin'].forEach(v => {
      const el = document.getElementById(`view-${v}`);
      if (el) el.classList.add('hidden');
  });
  adminAuthPreviewOpen = false;

  const activeView = document.getElementById(`view-${view}`);
  if (activeView) activeView.classList.remove('hidden');
  document.body.classList.toggle('public-view-active', view === 'public');

  if (view === 'public') {
      let sec = section || 'home';
      if (sec === 'profil') sec = 'profile';
      currentPublicSection = sec;
      document.querySelectorAll('.pub-sec').forEach(el => el.classList.add('hidden'));
      const target = document.getElementById(`pub-sec-${sec}`);
      if (target) target.classList.remove('hidden');

      document.querySelectorAll('.nav-btn').forEach(btn => {
          btn.classList.remove('active', 'text-blue-600');
          btn.classList.add('text-slate-600');
          if (btn.getAttribute('data-sec') === sec) {
              btn.classList.add('active', 'text-blue-600');
              btn.classList.remove('text-slate-600');
          }
      });
      document.querySelectorAll('.footer-nav-icon').forEach(btn => {
          btn.classList.toggle('active', btn.getAttribute('data-sec') === sec);
      });
      if (sec === 'profile') renderPublicProfile();
      else if (sec === 'chat') renderPublicContact([]);
      else renderPublicContent(false, sec);
      
      // Munculkan footer dinamis di dashboard publik.
      if (typeof renderDynamicFooter === 'function') renderDynamicFooter();
      if (typeof renderDynamicMenu === 'function') renderDynamicMenu();
  }
}

/* ================================================================
   RESET FORM & AUTO LOGOUT (BUG FIXED)
   ================================================================ */
function resetAuthForms() {
  const inputs = ['reg-first-name', 'reg-middle-name', 'reg-last-name', 'reg-name', 'reg-username', 'reg-email', 'reg-otp', 'reg-wa', 'reg-password', 'reg-password-confirm', 'reg-birth', 'reg-company', 'reg-company-address', 'reg-company-location-link', 'reg-position', 'login-identifier', 'login-password'];
  inputs.forEach(id => {
    const el = document.getElementById(id);
    if(el) el.value = '';
  });
  document.getElementById('reg-otp-box')?.classList.add('hidden');
  document.getElementById('company-location-map')?.classList.add('hidden');
  const locationStatus = document.getElementById('company-location-status');
  if (locationStatus) locationStatus.textContent = 'Lokasi hanya diambil setelah Anda menekan tombol.';
  resetKameraUI();
  if (typeof checkPasswordStrength === 'function') checkPasswordStrength();
}

window.addEventListener(
  'popstate',
  e => {
    isNavigatingHistory = true;

    if (e.state && e.state.view) {
      if (e.state.view === 'attendance') {
        if (currentUser) {
          handleLogout(false);
        }
        resetAuthForms();
      }
      renderView(e.state.view, e.state.section);
    } else {
      if (currentUser) handleLogout(false);
      resetAuthForms();
      renderView('attendance', null);
    }

    isNavigatingHistory = false;
  }
);

function switchView(
  view
) {
  navigateTo(
    view,
    null,
    true
  );
}

function togglePublicMenu(
  forceOpen
) {
  const menu = document.getElementById('mobile-menu');
  const trigger = document.getElementById('public-menu-toggle');
  const icon = document.getElementById('public-menu-icon');
  if (!menu || !trigger) return;

  const isOpen = typeof forceOpen === 'boolean'
    ? forceOpen
    : menu.classList.contains('hidden');

  menu.classList.toggle('hidden', !isOpen);
  trigger.setAttribute('aria-expanded', String(isOpen));
  trigger.setAttribute('aria-label', isOpen ? 'Tutup menu' : 'Buka menu');
  if (icon) {
    icon.classList.toggle('fa-bars', !isOpen);
    icon.classList.toggle('fa-xmark', isOpen);
  }
}

document.addEventListener('click', event => {
  if (!(event.target instanceof Element)) return;

  const clickedControl = event.target.closest('button:not(:disabled), a[href], [role="button"], [onclick]');
  if (clickedControl) {
    clickedControl.classList.remove('ui-click-feedback');
    void clickedControl.offsetWidth;
    clickedControl.classList.add('ui-click-feedback');
    window.clearTimeout(clickedControl.uiClickFeedbackTimer);
    clickedControl.uiClickFeedbackTimer = window.setTimeout(() => {
      clickedControl.classList.remove('ui-click-feedback');
    }, 380);
  }

  const menu = document.getElementById('mobile-menu');
  if (!menu || menu.classList.contains('hidden')) return;
  if (event.target.closest('#mobile-menu a[href]')) {
    togglePublicMenu(false);
    return;
  }
  if (event.target.closest('#mobile-menu, #public-menu-toggle')) return;
  togglePublicMenu(false);
});

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const menu = document.getElementById('mobile-menu');
  if (menu && !menu.classList.contains('hidden')) {
    togglePublicMenu(false);
    document.getElementById('public-menu-toggle')?.focus();
  }
  const legalModal = document.getElementById('modal');
  if (legalModal?.classList.contains('active')) closeModal();
  const helpModal = document.getElementById('help-modal');
  if (helpModal && !helpModal.classList.contains('hidden')) closeHelpCenter();
  const recoveryModal = document.getElementById('auth-recovery');
  if (recoveryModal && !recoveryModal.classList.contains('hidden')) closeRecoveryPanel();
  const faceModal = document.getElementById('face-verification-modal');
  if (faceModal && !faceModal.classList.contains('hidden')) closeFaceVerification();
});

function switchPublicSection(
  sec
) {
  const requestedSection = String(sec || 'home').toLowerCase();
  if (requestedSection === 'contact' || requestedSection === 'chat') {
      togglePublicMenu(false);
      navigateTo('public', 'chat', true);
      return;
  }

  const publicSection = ['career', 'career_timeline', 'career timeline'].includes(requestedSection)
      ? 'portfolio'
      : ['cv', 'lamaran', 'cv dan lamaran kerja', 'cv & lamaran kerja'].includes(requestedSection)
          ? 'documents'
          : ['profile', 'profil'].includes(requestedSection)
              ? 'profile'
          : requestedSection;
  if (publicSection !== 'documents') pendingProtectedDocumentsAccess = false;
  if (publicSection !== 'profile') pendingPublicProfileAccess = false;
  if (!['blog', 'gallery'].includes(publicSection)) pendingContentAction = null;
  togglePublicMenu(false);

  navigateTo(
    'public',
    publicSection,
    true
  );
}

/* ================================================================
   PRIVACY / TERMS MODAL
   ================================================================ */
async function openModal(
  type
) {

  currentType = type;

  const modal =
    document.getElementById(
      'modal'
    );

  const overlay =
    document.getElementById(
      'modalOverlay'
    );

  const title =
    document.getElementById(
      'modalTitle'
    );

  const body =
    document.getElementById(
      'modalBody'
    );

  title.textContent =
    type === 'privacy'
      ? 'Kebijakan Privasi'
      : 'Syarat dan Ketentuan';

  const sheetName =
    type === 'privacy'
      ? 'Privacy_Policy'
      : 'Terms_Conditions';

  let res = { data: [] };
  try {
    res = await getCachedData(sheetName);
  } catch (error) {
    showToast(error.message || 'Gagal memuat dokumen legal.', 'error');
    return;
  }

  const publishedRows = (res.data || []).filter(isRecordPublished);

  let html =
    '<div class="modal-date"><i class="fas fa-calendar-day"></i> Terakhir diperbarui: ' +
    getFormattedDate() +
    '</div>';

  if (publishedRows.length > 0) {

    publishedRows.forEach(
      (item, index) => {

        html +=
          '<div class="content-section">';

        html +=
          '<div class="section-title"><span class="section-num">' +
          (index + 1) +
          '</span>' +
          escapeHtml(
            item.Title ||
            item.Title_ID ||
            'Pasal'
          ) +
          '</div>';

        html +=
          '<p class="section-text whitespace-pre-line">' +
          escapeHtml(
            item.Content ||
            item.Description ||
            item.Content_ID ||
            ''
          ) +
          '</p>';

        html +=
          '</div>';
      }
    );

  } else {

    html +=
      '<p class="text-sm text-slate-500">Belum ada data hukum yang dimasukkan melalui Dashboard Admin.</p>';
  }

  html +=
    buildCheckboxSection(
      type
    );

  body.innerHTML =
    html;

  document
    .getElementById(
      'modalContainer'
    )
    .scrollTop = 0;

  modal.classList.add(
    'active'
  );

  overlay.classList.add(
    'active'
  );

  document.body.style.overflow =
    'hidden';
}

function closeModal() {

  clearCountdown();

  document
    .getElementById(
      'modal'
    )
    .classList.remove(
      'active'
    );

  document
    .getElementById(
      'modalOverlay'
    )
    .classList.remove(
      'active'
    );

  document.body.style.overflow =
    '';

  currentType = null;
}

function clearCountdown() {

  if (countdownTimer) {

    clearInterval(
      countdownTimer
    );

    countdownTimer = null;
  }
}

function buildCheckboxSection(type) {
  const label = type === 'privacy' ? 'Kebijakan Privasi' : 'Syarat dan Ketentuan';
  const id = type === 'privacy' ? 'cbPrivacy' : 'cbTerms';

  return `
    <div class="checkbox-section">
      <div class="checkbox-title"><i class="fas fa-triangle-exclamation"></i> Pernyataan Persetujuan</div>
      <label class="checkbox-label" for="${id}">
        <input type="checkbox" id="${id}" onchange="handleCheckbox('${type}', this.checked)">
        <span class="custom-check"><i class="fas fa-check"></i></span>
        <span class="checkbox-text">Saya telah membaca <strong>${label}</strong> dan menyetujuinya secara sadar serta tanpa paksaan. Persetujuan ini akan dicatat bersama data buku tamu saya.</span>
      </label>
      <p id="consent-save-status" class="mt-3 text-xs font-semibold text-amber-800" aria-live="polite">Centang untuk merekam persetujuan Anda.</p>
    </div>`;
}

async function saveLegalConsent(type, identity) {
  const consentLabel = type === 'privacy' ? 'Kebijakan Privasi' : 'Syarat dan Ketentuan';
  const result = await apiCall('POST', {
    action: 'insert',
    sheet: 'Visitor_Consents',
    user: identity.UserID || identity.Email,
    data: {
      Visitor_ID: identity.UserID || identity.Email,
      Attendance_ID: identity.UserID || identity.Email,
      Visitor_Name: identity.FullName,
      Visitor_Email: identity.Email,
      Consent_Type: consentLabel,
      Consent_Status: 'Setuju',
      Accepted_At: new Date().toISOString(),
      Policy_Version: 'current'
    }
  });

  if (!result || result.status !== 'success') {
    throw new Error(result?.message || 'Persetujuan gagal disimpan.');
  }

  invalidateCache('Visitor_Consents');
  return result;
}

async function handleCheckbox(type, checked) {
  const checkboxId = type === 'privacy' ? 'cbPrivacy' : 'cbTerms';
  const checkbox = document.getElementById(checkboxId);
  const status = document.getElementById('consent-save-status');
  if (!checked) {
    if (status) status.textContent = 'Centang untuk merekam persetujuan Anda.';
    return;
  }

  const identity = getChatIdentity();
  if (!identity) {
    if (checkbox) checkbox.checked = false;
    showToast('Isi buku tamu terlebih dahulu sebelum memberikan persetujuan.', 'warning');
    return;
  }

  if (checkbox) checkbox.disabled = true;
  if (status) status.textContent = 'Menyimpan persetujuan...';

  try {
    await saveLegalConsent(type, identity);
    closeModal();
    showToast('Persetujuan berhasil direkam.', 'success');
  } catch (error) {
    if (checkbox) {
      checkbox.checked = false;
      checkbox.disabled = false;
    }
    if (status) status.textContent = 'Persetujuan belum tersimpan. Silakan coba lagi.';
    showToast(error.message || 'Persetujuan gagal disimpan.', 'error');
  }
}

function getFormattedDate() {

  const now =
    new Date();

  const bulan = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember'
  ];

  const hari = [
    'Minggu',
    'Senin',
    'Selasa',
    'Rabu',
    'Kamis',
    'Jumat',
    'Sabtu'
  ];

  return (
    hari[now.getDay()] +
    ', ' +
    now.getDate() +
    ' ' +
    bulan[now.getMonth()] +
    ' ' +
    now.getFullYear()
  );
}

/* ================================================================
   PUBLIC PORTFOLIO
   ================================================================ */
