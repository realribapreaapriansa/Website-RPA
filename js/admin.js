function resetKameraUI() {
  isFaceVerified = false;
  tempFaceData = { front: '', right: '', left: '', descriptor: [], descriptors: {} };
  documentFaceDataUrl = '';

  // Kembalikan tombol UI Registrasi
  document.getElementById('reg-face-status')?.classList.add('hidden');
  document.getElementById('btn-reg-face')?.classList.remove('hidden');

  // Kembalikan tombol UI Login
  document.getElementById('login-face-status')?.classList.add('hidden');
  document.getElementById('btn-login-face')?.classList.remove('hidden');

  // Kembalikan tombol UI Recovery
  document.getElementById('rec-face-status')?.classList.add('hidden');
  document.getElementById('btn-rec-face')?.classList.remove('hidden');

  if (typeof checkPasswordMatch === 'function') checkPasswordMatch();
}

/* ================================================================
   TAB LOGIN & REGISTER CONTROLLER
   ================================================================ */
function showAuthPanel(panel) {
  if (typeof resetKameraUI === 'function') resetKameraUI(); 

  const lp = document.getElementById('auth-login-panel');
  const rp = document.getElementById('auth-register-panel');
  const lt = document.getElementById('auth-login-tab');
  const rt = document.getElementById('auth-register-tab');

  if (!lp || !rp) return;

  const isLogin = panel === 'login';
  lp.classList.toggle('hidden', !isLogin);
  rp.classList.toggle('hidden', isLogin);
  
  if (lt && rt) {
      if (isLogin) {
          lt.className = "flex-1 text-sm font-black py-3 rounded-xl bg-white text-blue-600 shadow-sm transition-all";
          rt.className = "flex-1 text-sm font-bold py-3 rounded-xl text-slate-500 hover:text-slate-700 transition-all";
      } else {
          rt.className = "flex-1 text-sm font-black py-3 rounded-xl bg-white text-blue-600 shadow-sm transition-all";
          lt.className = "flex-1 text-sm font-bold py-3 rounded-xl text-slate-500 hover:text-slate-700 transition-all";
      }
  }
}

/* ================================================================
   ADMIN & UI HELPERS
   ================================================================ */
function escapeHtml(v) {

  return String(v)
    .replace(
      /&/g,
      '&amp;'
    )
    .replace(
      /</g,
      '&lt;'
    )
    .replace(
      />/g,
      '&gt;'
    )
    .replace(
      /"/g,
      '&quot;'
    )
    .replace(
      /'/g,
      '&#039;'
    );
}

function initAdminBottomNav() {
  activeAdminSection = 'home';
  updateAdminBottomNav('home');
}

function stopAdminChatSync() {
  if (typeof chatSyncTimer !== 'undefined' && chatSyncTimer) {
    clearInterval(chatSyncTimer);
    chatSyncTimer = null;
  }
}

function updateAdminBottomNav(section) {
  const selected = ADMIN_BOTTOM_SECTIONS.find(item => item.id === section);
  document.querySelectorAll('[data-admin-section]').forEach(button => {
    const isActive = button.dataset.adminSection === section;
    button.classList.toggle('active', isActive);
    if (isActive) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  const title = document.getElementById('admin-context-title');
  if (title && selected) title.textContent = selected.label;
}

function openAdminSection(section) {
  const validSection = ADMIN_BOTTOM_SECTIONS.some(item => item.id === section) ? section : 'home';
  activeAdminSection = validSection;
  if (validSection === 'home') return renderAdminDashboardStats();
  if (validSection === 'visitors') return renderAdminVisitorPreview();
  return renderAdminSectionOverview(validSection);
}

function renderAdminFeatureCard(item) {
  let clickHandler = '';
  if (item.sheet) clickHandler = `loadAdminModule('${item.sheet}')`;
  else if (item.action === 'refresh') clickHandler = 'refreshManual(this)';
  else if (item.action === 'help') clickHandler = 'openHelpCenter()';
  else if (item.action === 'auth') clickHandler = 'previewAuthPortal()';
  else if (item.action === 'guestbook') clickHandler = "loadAdminModule('Guestbook_Control')";
  if (!clickHandler) return '';
  const capability = item.capability || (item.sheet && item.crud !== false ? 'Tambah · Ubah · Hapus' : '');

  return `<button type="button" onclick="${clickHandler}" class="group w-full min-h-[104px] rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">
    <span class="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition-colors group-hover:bg-blue-600 group-hover:text-white"><i class="fas ${escapeHtml(item.icon || 'fa-folder')}" aria-hidden="true"></i></span>
    <span class="block text-sm font-black text-slate-800">${escapeHtml(item.label)}</span>
    <span class="mt-1 block text-xs leading-relaxed text-slate-500">${escapeHtml(item.description || '')}</span>
    ${capability ? `<span class="mt-3 inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-black text-slate-500">${escapeHtml(capability)}</span>` : ''}
  </button>`;
}

function renderAdminSectionOverview(section) {
  const config = ADMIN_SECTION_GROUPS[section];
  if (!config) return renderAdminDashboardStats();

  stopAdminChatSync();
  activeAdminSection = section;
  activeModule = `admin-section:${section}`;
  updateAdminBottomNav(section);
  const welcomePanel = document.getElementById('welcome-panel');
  const tablePanel = document.getElementById('table-panel');
  const addButton = document.getElementById('btn-add');
  document.getElementById('admin-live-chat-panel')?.remove();
  if (tablePanel) tablePanel.classList.add('hidden');
  if (addButton) addButton.classList.add('hidden');
  if (!welcomePanel) return;

  welcomePanel.classList.remove('hidden');
  welcomePanel.innerHTML = `<div class="mx-auto w-full max-w-7xl space-y-7 animate-fade-in">
    <header class="rounded-3xl bg-gradient-to-r from-indigo-600 to-blue-600 p-6 text-white shadow-lg sm:p-8">
      <p class="text-xs font-black uppercase tracking-[.18em] text-blue-100">Pusat Kendali Website</p>
      <h2 class="mt-2 text-2xl font-black sm:text-3xl">${escapeHtml(config.title)}</h2>
      <p class="mt-2 max-w-2xl text-sm leading-relaxed text-blue-100">${escapeHtml(config.description)}</p>
    </header>
    ${config.groups.map(group => `<section class="space-y-3">
      <div><h3 class="text-lg font-black text-slate-900">${escapeHtml(group.title)}</h3>${group.description ? `<p class="mt-1 text-xs text-slate-500">${escapeHtml(group.description)}</p>` : ''}</div>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">${group.items.map(renderAdminFeatureCard).join('')}</div>
    </section>`).join('')}
  </div>`;
}

async function renderAdminVisitorPreview() {
  stopAdminChatSync();
  activeAdminSection = 'visitors';
  activeModule = 'admin-section:visitors';
  updateAdminBottomNav('visitors');
  const welcomePanel = document.getElementById('welcome-panel');
  const tablePanel = document.getElementById('table-panel');
  const addButton = document.getElementById('btn-add');
  document.getElementById('admin-live-chat-panel')?.remove();
  if (tablePanel) tablePanel.classList.add('hidden');
  if (addButton) addButton.classList.add('hidden');
  if (!welcomePanel) return;

  welcomePanel.classList.remove('hidden');
  welcomePanel.innerHTML = '<div class="rounded-3xl border border-slate-200 bg-white p-10 text-center text-slate-500"><i class="fas fa-circle-notch fa-spin mb-3 text-3xl text-blue-600"></i><p class="font-bold">Memuat pratinjau akun...</p></div>';

  try {
    const result = await getCachedData('Users');
    adminVisitorPreviewRecords = (result.data || []).filter(user => String(user.Role || '').toLowerCase() !== 'superadmin');
    if (!adminVisitorPreviewRecords.length) {
      welcomePanel.innerHTML = '<div class="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-8 text-center"><i class="fas fa-user-plus mb-3 text-3xl text-slate-300"></i><h2 class="text-xl font-black text-slate-800">Pratinjau Akun</h2><p class="mt-2 text-sm text-slate-500">Belum ada akun Visitor yang dapat dipratinjau.</p></div>';
      return;
    }

    welcomePanel.innerHTML = `<div class="mx-auto w-full max-w-5xl space-y-5 animate-fade-in">
      <header><p class="text-xs font-black uppercase tracking-widest text-blue-600">Dashboard Visitors · Akun</p><h2 class="mt-1 text-2xl font-black text-slate-900 sm:text-3xl">Pratinjau Akun</h2><p class="mt-2 text-sm text-slate-500">Pilih akun untuk melihat informasi profil yang tampil bagi Visitor.</p></header>
      <label class="block max-w-xl text-xs font-bold text-slate-700">Pilih akun Visitor<select id="admin-visitor-preview-select" onchange="renderAdminVisitorAccountPreview(this.value)" class="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm font-semibold outline-none focus:border-blue-500">
        ${adminVisitorPreviewRecords.map((user, index) => `<option value="${index}">${escapeHtml(safeText(user.FullName || user.Nama || user.Username, `Visitor ${index + 1}`))} · ${escapeHtml(safeText(user.Email, 'tanpa email'))}</option>`).join('')}
      </select></label>
      <div id="admin-visitor-account-preview"></div>
    </div>`;
    renderAdminVisitorAccountPreview('0');
  } catch (error) {
    welcomePanel.innerHTML = '<div class="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center font-bold text-rose-700">Data akun Visitor tidak dapat dimuat. Periksa koneksi lalu coba lagi.</div>';
  }
}

function renderAdminVisitorAccountPreview(index) {
  const target = document.getElementById('admin-visitor-account-preview');
  const user = adminVisitorPreviewRecords[Number(index)];
  if (!target || !user) return;

  const name = safeText(user.FullName || user.Nama || user.Username, 'Visitor');
  const email = safeText(user.Email, '-');
  const image = safeUrl(user.Profile_Image_URL || user.Avatar_URL || user.Photo_URL || user.Foto_URL);
  const fields = [
    ['Nama Lengkap', name],
    ['Email', email],
    ['Username', safeText(user.Username, '-')],
    ['Profesi', safeText(user.Position || user.Profession, '-')],
    ['Perusahaan', safeText(user.Company || user.Company_Name, '-')],
    ['WhatsApp', safeText(user.WhatsApp || user.Phone, '-')],
    ['Status', safeText(user.Status, 'Aktif')]
  ];

  target.innerHTML = `<article class="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
    <div class="flex flex-col items-center gap-4 bg-gradient-to-r from-blue-600 to-indigo-600 p-6 text-center text-white sm:flex-row sm:text-left">
      ${image ? `<img src="${escapeHtml(image)}" alt="Foto profil ${escapeHtml(name)}" class="h-20 w-20 rounded-2xl border-2 border-white/50 bg-white object-cover">` : `<span class="flex h-20 w-20 items-center justify-center rounded-2xl bg-white/15 text-3xl font-black">${escapeHtml(name.charAt(0).toUpperCase())}</span>`}
      <div><p class="text-xs font-bold uppercase tracking-wider text-blue-100">Akun Visitor</p><h3 class="mt-1 text-2xl font-black">${escapeHtml(name)}</h3><p class="mt-1 text-sm text-blue-100">${escapeHtml(email)}</p></div>
    </div>
    <div class="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 sm:p-7">${fields.map(([label, value]) => `<div class="rounded-xl bg-slate-50 p-4"><p class="text-[10px] font-black uppercase tracking-wider text-slate-400">${escapeHtml(label)}</p><p class="mt-1 break-words text-sm font-bold text-slate-800">${escapeHtml(value)}</p></div>`).join('')}</div>
  </article>`;
}

function previewAuthPortal() {
  const loginView = document.getElementById('view-login');
  if (!loginView) return;
  adminAuthPreviewOpen = true;
  resetAuthForms();
  showAuthPanel('login');
  loginView.classList.remove('hidden');
}

function closeLoginPortal() {
  const loginView = document.getElementById('view-login');
  if (adminAuthPreviewOpen) {
    adminAuthPreviewOpen = false;
    if (loginView) loginView.classList.add('hidden');
    resetAuthForms();
    return;
  }
  history.back();
}

function renderAdminGuestbookControl(result) {
  const panel = document.getElementById('welcome-panel');
  if (!panel) return;

  const rows = result?.data || [];
  const record = rows.find(row => row.Status === 'publish' || row.Status === 'active') || rows[0];
  const idField = result?.headers?.[0] || 'BrandingID';
  const recordId = safeText(record?.[idField] || record?.id, '');
  const status = String(record?.Guestbook_Status || 'Open').trim().toLowerCase();
  const isClosed = ['close', 'closed', 'tutup', 'maintenance'].includes(status);
  const statusLabel = isClosed ? 'Tutup · Mode Pemeliharaan' : 'Buka · Operasi';

  panel.classList.remove('hidden');
  panel.innerHTML = `<section data-guestbook-control data-record-id="${escapeHtml(recordId)}" data-id-field="${escapeHtml(idField)}" data-status="${isClosed ? 'Close' : 'Open'}" class="mx-auto w-full max-w-3xl space-y-5 animate-fade-in">
    <header><p class="text-xs font-black uppercase tracking-widest text-blue-600">Dashboard Admin · Pengaturan Website</p><h2 class="mt-1 text-2xl font-black text-slate-900 sm:text-3xl">Kendali Buku Tamu</h2></header>
    <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <p class="text-xs font-black uppercase tracking-wider text-slate-400">Status Saat Ini</p>
      <p class="mt-2 text-lg font-black ${isClosed ? 'text-rose-600' : 'text-emerald-600'}">${statusLabel}</p>
    </div>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <button type="button" onclick="saveGuestbookControl('Close', this)" ${recordId ? '' : 'disabled'} class="min-h-16 rounded-2xl border border-rose-200 bg-white px-5 py-4 text-sm font-black text-rose-700 shadow-sm transition-colors hover:bg-rose-600 hover:text-white disabled:cursor-not-allowed"><i class="fas fa-screwdriver-wrench mr-2"></i>Tutup (Mode Pemeliharaan)</button>
      <button type="button" onclick="saveGuestbookControl('Open', this)" ${recordId ? '' : 'disabled'} class="min-h-16 rounded-2xl border border-emerald-200 bg-white px-5 py-4 text-sm font-black text-emerald-700 shadow-sm transition-colors hover:bg-emerald-600 hover:text-white disabled:cursor-not-allowed"><i class="fas fa-door-open mr-2"></i>Buka (Operasi)</button>
    </div>
    ${recordId ? '' : '<p class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold text-amber-800">Data Web Branding belum tersedia, jadi status buku tamu belum dapat diubah.</p>'}
  </section>`;
}

async function saveGuestbookControl(status, button) {
  const panel = button?.closest('[data-guestbook-control]');
  const recordId = panel?.dataset.recordId?.trim();
  if (!panel || !recordId) return showToast('Data kendali buku tamu tidak ditemukan.', 'error');

  const requestedStatus = status === 'Close' ? 'Close' : 'Open';
  if (panel.dataset.status === requestedStatus) {
    return showToast(requestedStatus === 'Close' ? 'Buku tamu sudah dalam mode pemeliharaan.' : 'Buku tamu sudah dalam status operasi.', 'info');
  }

  const cachedBranding = memoryCache.Web_Branding;
  const idField = panel.dataset.idField || cachedBranding?.headers?.[0] || 'BrandingID';
  const previousRows = cachedBranding?.data || [];
  const updatedRows = previousRows.map(row => String(row[idField] || row.id || '') === recordId
    ? { ...row, Guestbook_Status: requestedStatus }
    : row);
  const optimisticResult = { headers: cachedBranding?.headers || [idField], data: updatedRows };

  toggleLoader(true);
  try {
    const result = await apiCall('POST', {
      action: 'update',
      sheet: 'Web_Branding',
      user: currentUser?.UserID || 'System',
      data: { id: recordId, Guestbook_Status: requestedStatus }
    });

    if (result?.status !== 'success') {
      showToast(result?.message || 'Status buku tamu gagal diperbarui.', 'error');
      return;
    }

    invalidateCache('Web_Branding');
    try {
      const refreshed = await getCachedData('Web_Branding', true);
      applyWebBranding(refreshed.data || []);
      renderAdminGuestbookControl(refreshed);
    } catch (refreshError) {
      applyWebBranding(updatedRows);
      renderAdminGuestbookControl(optimisticResult);
    }
    showToast(requestedStatus === 'Close' ? 'Buku tamu ditutup. Mode pemeliharaan aktif.' : 'Buku tamu dibuka. Operasi aktif.', 'success');
  } catch (error) {
    showToast(error.message || 'Status buku tamu gagal diperbarui.', 'error');
  } finally {
    toggleLoader(false);
  }
}

function buildAdminDynamicMenuRow(record = {}) {
  const menuId = escapeHtml(safeText(record._menuId, ''));
  const section = escapeHtml(safeText(record.Section, ''));
  const label = escapeHtml(safeText(record.Label, ''));
  const icon = escapeHtml(safeText(record.Icon, ''));
  const url = escapeHtml(safeText(record.URL, ''));
  const position = Number(record.Position || 1);
  const isCore = record.__core === true;
  const isEnabled = typeof record.__enabled === 'boolean' ? record.__enabled : isFooterRecordActive(record);
  const kind = isCore ? 'Menu website' : 'Menu tambahan';

  return `<div data-admin-dynamic-menu-row data-menu-id="${menuId}" data-menu-section="${section}" data-core-menu="${isCore ? 'true' : 'false'}" class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
    <div class="mb-4 flex items-center justify-between gap-3"><span class="text-xs font-black uppercase tracking-widest text-slate-500">${kind}</span><button type="button" onclick="removeAdminDynamicMenuRow(this)" class="text-xs font-bold text-rose-600 hover:text-rose-700">Hapus dari menu</button></div>
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <label class="block text-xs font-bold text-slate-700">Nama Menu<input type="text" data-menu-label value="${label}" placeholder="Nama yang tampil di menu" class="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm font-normal outline-none focus:border-blue-500"></label>
      <label class="block text-xs font-bold text-slate-700">Kunci / Section<input type="text" data-menu-section value="${section}" ${isCore ? 'readonly' : ''} placeholder="contoh: layanan-saya" class="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm font-normal outline-none focus:border-blue-500 ${isCore ? 'cursor-not-allowed opacity-70' : ''}"></label>
      <label class="block text-xs font-bold text-slate-700">Ikon Font Awesome<input type="text" data-menu-icon value="${icon}" placeholder="fas fa-link" class="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm font-normal outline-none focus:border-blue-500"></label>
      <label class="block text-xs font-bold text-slate-700">URL Tujuan<input type="url" data-menu-url value="${url}" ${isCore ? 'disabled' : ''} placeholder="https://" class="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm font-normal outline-none focus:border-blue-500 ${isCore ? 'cursor-not-allowed opacity-70' : ''}"></label>
      <label class="block text-xs font-bold text-slate-700">Urutan Tampil<input type="number" data-menu-position min="1" step="1" value="${position}" class="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm font-normal outline-none focus:border-blue-500"></label>
      <label class="flex items-center gap-2 self-end pb-3 text-xs font-bold text-slate-700"><input type="checkbox" data-menu-enabled ${isEnabled ? 'checked' : ''} class="h-4 w-4 accent-blue-600">Tampilkan di menu</label>
    </div>
  </div>`;
}

function addAdminDynamicMenuRow() {
  const list = document.getElementById('admin-dynamic-menu-list');
  if (list) list.insertAdjacentHTML('beforeend', buildAdminDynamicMenuRow({ __enabled: false, Position: list.children.length + 1 }));
}

function removeAdminDynamicMenuRow(button) {
  const row = button?.closest('[data-admin-dynamic-menu-row]');
  if (!row) return;
  if (row.dataset.menuId || row.dataset.coreMenu === 'true') {
    row.dataset.removed = 'true';
    row.classList.add('hidden');
  } else {
    row.remove();
  }
}

function renderAdminDynamicMenuEditor(result) {
  const panel = document.getElementById('welcome-panel');
  if (!panel) return;

  const idField = result?.headers?.[0] || 'MenuID';
  const allRows = result?.data || [];
  const editableRows = allRows.filter(row => !isFooterMenuSection(row.Section));
  const coreRows = new Map();
  const customRows = [];
  editableRows.forEach(row => {
    const coreKey = getPublicCoreMenuKey(row.Section);
    if (coreKey) coreRows.set(coreKey, row);
    else customRows.push({ ...row, _menuId: safeText(row[idField], '') });
  });

  const coreItems = PUBLIC_CORE_MENU_ITEMS.map(item => {
    const stored = coreRows.get(item.key);
    return {
      ...item,
      ...(stored || {}),
      _menuId: safeText(stored?.[idField], ''),
      Section: item.key,
      Label: safeText(stored?.Label, item.label),
      Icon: safeText(stored?.Icon, item.icon),
      URL: '',
      Position: safeText(stored?.Position, String(item.position)),
      Status: stored?.Status || 'publish',
      __core: true,
      __enabled: stored ? isFooterRecordActive(stored) : true
    };
  });
  customRows.sort((a, b) => Number(a.Position || 0) - Number(b.Position || 0));

  panel.classList.remove('hidden');
  panel.innerHTML = `<form data-admin-dynamic-menu-editor data-id-field="${escapeHtml(idField)}" class="mx-auto w-full max-w-6xl space-y-6 animate-fade-in">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p class="text-xs font-black uppercase tracking-widest text-blue-600">Dashboard Publik · Footer Atas</p><h2 class="mt-1 text-2xl font-black text-slate-900 sm:text-3xl">Taskbar & Site Map</h2><p class="mt-2 max-w-2xl text-sm text-slate-500">Kelola menu utama, urutan, ikon, dan tautan tambahan. Menu utama mengarah ke bagian website; menu tambahan memerlukan URL.</p></div><button type="button" onclick="addAdminDynamicMenuRow()" class="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-50 px-4 py-3 text-xs font-black text-blue-700 hover:bg-blue-100"><i class="fas fa-plus"></i>Tambah Menu</button></header>
    <section class="space-y-3"><div><h3 class="text-lg font-black text-slate-900">Menu Utama Website</h3><p class="mt-1 text-xs text-slate-500">Tombol ini dipakai pada Taskbar dan Site Map footer.</p></div><div id="admin-dynamic-core-menu-list" class="space-y-3">${coreItems.map(buildAdminDynamicMenuRow).join('')}</div></section>
    <section class="space-y-3"><div><h3 class="text-lg font-black text-slate-900">Menu Tambahan</h3><p class="mt-1 text-xs text-slate-500">Gunakan URL publik untuk membuat tautan halaman atau layanan tambahan.</p></div><div id="admin-dynamic-menu-list" class="space-y-3">${customRows.map(buildAdminDynamicMenuRow).join('')}</div></section>
    <div class="flex justify-end"><button type="button" onclick="saveAdminDynamicMenu(this)" class="w-full rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-black text-white shadow-lg shadow-blue-600/20 hover:bg-blue-700 sm:w-auto"><i class="fas fa-floppy-disk mr-2"></i>Simpan Menu Website</button></div>
  </form>`;
}

async function saveAdminDynamicMenu(button) {
  const form = button?.closest('[data-admin-dynamic-menu-editor]');
  if (!form) return showToast('Form Taskbar & Site Map tidak ditemukan.', 'error');

  const idField = form.dataset.idField || 'MenuID';
  const updates = [];
  const usedSections = new Set();
  const rows = Array.from(form.querySelectorAll('[data-admin-dynamic-menu-row]'));
  const newSection = row => row.dataset.coreMenu === 'true'
    ? row.dataset.menuSection.trim()
    : (row.querySelector('[data-menu-section]')?.value.trim() || '').replace(/\s+/g, '_');

  for (const [index, row] of rows.entries()) {
    const core = row.dataset.coreMenu === 'true';
    const menuId = row.dataset.menuId.trim();
    const section = newSection(row);
    const label = row.querySelector('[data-menu-label]')?.value.trim() || '';
    const icon = row.querySelector('[data-menu-icon]')?.value.trim() || '';
    const urlRaw = core ? '' : (row.querySelector('[data-menu-url]')?.value.trim() || '');
    const url = safeUrl(urlRaw);
    const enabled = row.dataset.removed !== 'true' && Boolean(row.querySelector('[data-menu-enabled]')?.checked);
    const position = Math.max(1, Number(row.querySelector('[data-menu-position]')?.value || index + 1));

    if (!core && row.dataset.removed === 'true') {
      if (menuId) updates.push({ action: 'update', data: { id: menuId, Status: 'draft' } });
      continue;
    }
    if (!core && !menuId && !label && !section && !icon && !urlRaw) continue;
    if (!section || !label) return showToast('Setiap menu perlu Nama Menu dan Kunci/Section.', 'error');
    if (icon && !/^[a-z0-9\s-]+$/i.test(icon)) return showToast(`Ikon menu ${label} harus berupa kelas Font Awesome.`, 'error');
    if (urlRaw && !url) return showToast(`URL menu ${label} tidak valid.`, 'error');
    if (!core && enabled && !url) return showToast(`Isi URL tujuan untuk menu tambahan ${label}.`, 'error');
    if (!core && getPublicCoreMenuKey(section)) return showToast('Gunakan baris Menu Utama untuk mengatur menu bawaan website.', 'error');
    if (isFooterMenuSection(section)) return showToast('Section footer dikelola melalui menu Footer Bawah.', 'error');

    const normalized = normalizeDynamicMenuSection(section);
    if (usedSections.has(normalized)) return showToast('Kunci/Section menu harus unik.', 'error');
    usedSections.add(normalized);

    updates.push({
      action: menuId ? 'update' : 'insert',
      data: {
        ...(menuId ? { id: menuId } : {}),
        Label: label,
        Section: section,
        Icon: icon,
        URL: url,
        Position: String(position),
        Status: enabled ? 'publish' : 'draft'
      }
    });
  }

  if (!updates.length) return showToast('Belum ada perubahan menu untuk disimpan.', 'warning');
  toggleLoader(true);
  try {
    for (const update of updates) {
      const result = await apiCall('POST', {
        action: update.action,
        sheet: 'Dynamic_Menu',
        user: currentUser?.UserID || 'System',
        data: update.data
      });
      if (result?.status !== 'success') throw new Error(result?.message || 'Menu website gagal disimpan.');
    }

    invalidateCache('Dynamic_Menu');
    const refreshed = await getCachedData('Dynamic_Menu', true);
    await Promise.all([renderDynamicMenu(), renderDynamicFooter()]);
    await loadAdminModule('Dynamic_Menu', true);
    showToast('Taskbar dan Site Map berhasil diperbarui.', 'success');
    return refreshed;
  } catch (error) {
    invalidateCache('Dynamic_Menu');
    await loadAdminModule('Dynamic_Menu', true);
    showToast(error.message || 'Menu website gagal disimpan.', 'error');
    return false;
  } finally {
    toggleLoader(false);
  }
}

async function loadAdminModule(sheetName, force = false) {
  activeModule = sheetName;
  if (sheetName !== 'Live_Chat') stopAdminChatSync();

  const publicModules = ['Home', 'Profile', 'Contact', 'Portfolio', 'Career_Timeline', 'Documents', 'Gallery', 'Blog', 'Web_Branding', 'Dynamic_Menu', 'Banners', 'Popups', 'Bantuan', 'Footer', 'Privacy_Policy', 'Terms_Conditions'];
  const interactionModules = ['Live_Chat', 'Notifications', 'Newsletter', 'Bookmarks'];
  const adminModules = ['Guestbook_Control', 'System_Logs', 'Visitor_Attendance', 'Users', 'Visitor_Consents', 'Analytics'];
  if (interactionModules.includes(sheetName)) activeAdminSection = 'interactions';
  else if (sheetName === 'Web_Branding') {
    if (!['public', 'admin'].includes(activeAdminSection)) activeAdminSection = 'public';
  } else if (publicModules.includes(sheetName)) activeAdminSection = 'public';
  else if (adminModules.includes(sheetName)) activeAdminSection = 'admin';
  updateAdminBottomNav(activeAdminSection);

  const welcomePanel = document.getElementById('welcome-panel');
  const tablePanel = document.getElementById('table-panel');
  const moduleTitle = document.getElementById('admin-module-title');
  const addButton = document.getElementById('btn-add');
  if (welcomePanel) welcomePanel.classList.add('hidden');
  if (!tablePanel) return;
  
  // Hapus UI Chat Admin jika sebelumnya ada
  const existingChat = document.getElementById('admin-live-chat-panel');
  if (existingChat) existingChat.remove();

  if (sheetName === 'Guestbook_Control') {
    if (welcomePanel) {
      welcomePanel.classList.remove('hidden');
      welcomePanel.innerHTML = '<div class="data-loading"><div class="data-loading-inner"><span class="data-loading-spinner"></span><span>Memuat kendali buku tamu...</span></div></div>';
    }
    tablePanel.classList.add('hidden');
    if (addButton) addButton.classList.add('hidden');

    try {
      const result = await getCachedData('Web_Branding', force);
      renderAdminGuestbookControl(result);
    } catch (error) {
      if (welcomePanel) welcomePanel.innerHTML = '<div class="mx-auto max-w-3xl rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center font-bold text-rose-700">Kendali buku tamu tidak dapat dimuat. Periksa koneksi lalu coba lagi.</div>';
      showToast(error.message || 'Gagal memuat kendali buku tamu.', 'error');
    }
    return;
  }

  if (sheetName === 'Dynamic_Menu') {
    if (welcomePanel) {
      welcomePanel.classList.remove('hidden');
      welcomePanel.innerHTML = '<div class="data-loading"><div class="data-loading-inner"><span class="data-loading-spinner"></span><span>Memuat Taskbar & Site Map...</span></div></div>';
    }
    tablePanel.classList.add('hidden');
    if (addButton) addButton.classList.add('hidden');

    try {
      const result = await getCachedData('Dynamic_Menu', force);
      renderAdminDynamicMenuEditor(result);
    } catch (error) {
      if (welcomePanel) welcomePanel.innerHTML = '<div class="mx-auto max-w-3xl rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center font-bold text-rose-700">Taskbar & Site Map tidak dapat dimuat. Periksa koneksi lalu coba lagi.</div>';
      showToast(error.message || 'Gagal memuat Taskbar & Site Map.', 'error');
    }
    return;
  }

    if (sheetName === 'Footer') {
      if (welcomePanel) {
        welcomePanel.classList.remove('hidden');
        welcomePanel.innerHTML = '<div class="data-loading"><div class="data-loading-inner"><span class="data-loading-spinner"></span><span>Memuat pengaturan footer...</span></div></div>';
      }
      tablePanel.classList.add('hidden');
      if (addButton) addButton.classList.add('hidden');

      try {
        const [contactResult, menuResult] = await Promise.all([
          getCachedData('Contact', force),
          getCachedData('Dynamic_Menu', force)
        ]);
        renderAdminFooterEditor(contactResult.data || [], menuResult.data || [], contactResult.headers || [], menuResult.headers || []);
      } catch (error) {
        if (welcomePanel) welcomePanel.innerHTML = '<div class="p-6 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 font-bold">Footer tidak dapat dimuat. Periksa koneksi lalu refresh.</div>';
        showToast(error.message || 'Gagal memuat data footer.', 'error');
      }
      return;
    }

  // === JIKA KLIK MENU LIVE CHAT ===
  if (sheetName === 'Live_Chat') {
      tablePanel.classList.add('hidden'); // Sembunyikan tabel standar
      
      const chatPanel = document.createElement('div');
      chatPanel.id = 'admin-live-chat-panel';
      chatPanel.className = 'w-full max-w-7xl mx-auto animate-fade-in mb-8 mt-4';
      chatPanel.innerHTML = buildChatUI('admin');
      tablePanel.parentNode.appendChild(chatPanel);
      
      activeChatRoom = '';
      if (typeof renderAdminChatRooms === 'function') {
        try {
          await renderAdminChatRooms();
          const firstContact = adminChatContacts[0];
          if (firstContact) switchChatRoom(firstContact.room);
          else {
            const messages = document.getElementById('chat-messages-container');
            if (messages) messages.innerHTML = '<div class="text-center text-slate-400 text-xs my-auto">Belum ada kontak buku tamu untuk memulai chat pribadi.</div>';
          }
        } catch (error) {
          console.error('Gagal memuat kontak chat:', error);
          showToast(error.message || 'Kontak chat gagal dimuat.', 'error');
        }
      }
      if (typeof chatSyncTimer !== 'undefined' && chatSyncTimer) clearInterval(chatSyncTimer);
      chatSyncTimer = setInterval(syncChatMessages, 5000);
      return;
  }
  
  // Tampilkan tabel standar dan ambil data untuk modul terpilih.
  tablePanel.classList.remove('hidden');
  const moduleTitles = {
    Home: 'Konten Home',
    Profile: 'Profil Publik',
    Contact: 'Contact Website',
    Portfolio: 'Portofolio',
    Career_Timeline: 'Career',
    Documents: 'CV & Lamaran Kerja',
    Gallery: 'Gallery',
    Blog: 'Blog',
    Web_Branding: 'Logo, Nama & Pengaturan Website',
    Dynamic_Menu: 'Taskbar Menu',
    Banners: 'Banner Website',
    Popups: 'Pop-up Website',
    Bantuan: 'Pusat Bantuan',
    Privacy_Policy: 'Privacy Policy',
    Terms_Conditions: 'Terms & Conditions',
    Notifications: 'Notification',
    Newsletter: 'Newsletter',
    Bookmarks: 'Bookmark Visitor',
    System_Logs: 'System Logs',
    Visitor_Attendance: 'Visitor Attendance',
    Visitor_Consents: 'Persetujuan Legal',
    Users: 'Users',
    Analytics: 'Analytics'
  };
  if (moduleTitle) moduleTitle.textContent = moduleTitles[sheetName] || sheetName.replace(/_/g, ' ');
  if (addButton) addButton.classList.remove('hidden');

  const tbody = document.getElementById('admin-tbody');
  if (tbody) {
    tbody.innerHTML = '<tr><td colspan="10" class="text-center py-16 animate-pulse"><i class="fas fa-circle-notch fa-spin text-4xl text-blue-600 mb-3"></i><br><span class="font-bold text-slate-500">Memuat data...</span></td></tr>';
  }

  try {
    const result = await getCachedData(sheetName, force);
    renderAdminTable(result.headers || [], result.data || []);
  } catch (error) {
    if (tbody) {
      tbody.innerHTML = '<tr><td colspan="10" class="text-center py-12 text-rose-600 font-bold">Gagal memuat data modul. Periksa koneksi lalu refresh.</td></tr>';
    }
    showToast(error.message || 'Gagal memuat data modul.', 'error');
  }
}

function buildFooterProductAdminRow(record = {}, menuIdField = 'MenuID') {
  const menuId = escapeHtml(safeText(record[menuIdField] || record.MenuID || record.SocialID || record.ID || record.id, ''));
  const productKey = escapeHtml(getFooterProductKey(record.Section));
  const name = escapeHtml(safeText(record.Label, ''));
  const url = escapeHtml(safeText(record.URL, ''));
  const icon = escapeHtml(safeText(record.Icon, ''));
  const enabled = Boolean(menuId) && isFooterRecordActive(record);

  return `<div data-footer-product-row data-menu-id="${menuId}" data-product-key="${productKey}" class="footer-admin-company-row">
    <div class="mb-4 flex items-center justify-between gap-3">
      <span class="text-xs font-black uppercase tracking-widest text-slate-500">Produk atau layanan</span>
      <button type="button" onclick="removeFooterProductAdminRow(this)" class="text-xs font-bold text-rose-600 hover:text-rose-700">Hapus dari daftar</button>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <label class="block text-xs font-bold text-slate-700">Nama Produk/Layanan<input type="text" data-product-name value="${name}" placeholder="Nama produk atau layanan" class="mt-1 w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-normal outline-none focus:border-blue-500"></label>
      <label class="block text-xs font-bold text-slate-700">URL Tautan<input type="url" data-product-url value="${url}" placeholder="https://" class="mt-1 w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-normal outline-none focus:border-blue-500"></label>
      <label class="block text-xs font-bold text-slate-700">Logo (kelas ikon atau URL gambar)<input type="text" data-product-icon value="${icon}" placeholder="fas fa-globe atau https://.../logo.png" class="mt-1 w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-normal outline-none focus:border-blue-500"></label>
      <label class="flex items-center gap-2 text-xs font-bold text-slate-700 sm:pt-6"><input type="checkbox" data-product-enabled ${enabled ? 'checked' : ''} class="h-4 w-4 accent-blue-600">Tampilkan di footer</label>
    </div>
  </div>`;
}

function addFooterProductAdminRow() {
  const list = document.getElementById('footer-product-admin-list');
  if (list) list.insertAdjacentHTML('beforeend', buildFooterProductAdminRow());
}

function removeFooterProductAdminRow(button) {
  const row = button?.closest('[data-footer-product-row]');
  if (!row) return;
  if (row.dataset.menuId) {
    row.dataset.removed = 'true';
    row.classList.add('hidden');
  } else {
    row.remove();
  }
}

function buildFooterCooperationAdminRow(group = {}) {
  const key = escapeHtml(safeText(group.key, ''));
  const mouId = escapeHtml(safeText(group.mouId, ''));
  const websiteId = escapeHtml(safeText(group.websiteId, ''));
  const name = escapeHtml(safeText(group.name, ''));
  const logoUrl = escapeHtml(safeText(group.logoUrl, ''));
  const mouUrl = escapeHtml(safeText(group.mouUrl, ''));
  const websiteUrl = escapeHtml(safeText(group.websiteUrl, ''));

  return `<div data-footer-company-row data-company-key="${key}" data-mou-id="${mouId}" data-website-id="${websiteId}" class="footer-admin-company-row">
    <div class="mb-4 flex items-center justify-between gap-3">
      <span class="text-xs font-black uppercase tracking-widest text-slate-500">Perusahaan kerja sama</span>
      <button type="button" onclick="removeFooterCooperationAdminRow(this)" class="text-xs font-bold text-rose-600 hover:text-rose-700">Hapus dari daftar</button>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <label class="block text-xs font-bold text-slate-700">Nama Perusahaan<input type="text" data-company-name value="${name}" placeholder="Nama perusahaan" class="mt-1 w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-normal outline-none focus:border-blue-500"></label>
      <label class="block text-xs font-bold text-slate-700">URL Logo Perusahaan<input type="url" data-company-logo value="${logoUrl}" placeholder="https://.../logo.png" class="mt-1 w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-normal outline-none focus:border-blue-500"></label>
      <label class="block text-xs font-bold text-slate-700">URL Dokumen MoU<input type="url" data-company-mou value="${mouUrl}" placeholder="https://.../mou.pdf" class="mt-1 w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-normal outline-none focus:border-blue-500"></label>
      <label class="block text-xs font-bold text-slate-700">URL Situs Web Perusahaan<input type="url" data-company-website value="${websiteUrl}" placeholder="https://perusahaan.co.id" class="mt-1 w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-normal outline-none focus:border-blue-500"></label>
    </div>
  </div>`;
}

function addFooterCooperationAdminRow() {
  const list = document.getElementById('footer-cooperation-admin-list');
  if (list) list.insertAdjacentHTML('beforeend', buildFooterCooperationAdminRow());
}

function removeFooterCooperationAdminRow(button) {
  const row = button?.closest('[data-footer-company-row]');
  if (!row) return;
  if (row.dataset.mouId || row.dataset.websiteId) {
    row.dataset.removed = 'true';
    row.classList.add('hidden');
  } else {
    row.remove();
  }
}

function renderAdminFooterEditor(rows, socialRows = [], contactHeaders = [], menuHeaders = []) {
  const panel = document.getElementById('welcome-panel');
  if (!panel) return;

  const contact = rows.find(isRecordPublished) || rows[0];
  if (!contact) {
    panel.innerHTML = '<div class="p-6 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 font-bold">Data Contact belum tersedia. Tambahkan satu data Contact terlebih dahulu.</div>';
    return;
  }
  const contactIdField = contactHeaders?.[0] || 'ContactID';
  const contactRecordId = safeText(contact[contactIdField] || contact.ContactID || contact.ProfileID || contact.ID || contact.id, '');
  const menuIdField = menuHeaders?.[0] || 'MenuID';

  const fields = [
    { key: 'Email', label: 'Email', type: 'email' },
    { key: 'WhatsApp', label: 'WhatsApp', type: 'tel' },
    { key: 'Address', label: 'Alamat', type: 'textarea' }
  ];
  const socialRecords = new Map();
  const cooperationRecords = new Map();
  const productRecords = [];
  const legacyChatRecords = [];
  (socialRows || []).forEach(row => {
    const key = getFooterSocialKey(row.Section);
    if (key) socialRecords.set(key, row);

    const cooperation = getFooterCooperationParts(row.Section);
    if (cooperation) {
      const group = cooperationRecords.get(cooperation.key) || {
        key: cooperation.key,
        position: Number(row.Position || 0),
        name: '',
        logoUrl: '',
        mouId: '',
        mouUrl: '',
        websiteId: '',
        websiteUrl: ''
      };
      group.name = safeText(row.Label, group.name);
      group.logoUrl = safeText(row.Icon, group.logoUrl);
      group.position = Math.min(group.position || Number(row.Position || 0), Number(row.Position || 0));
      group[cooperation.type === 'mou' ? 'mouId' : 'websiteId'] = safeText(row[menuIdField] || row.MenuID || row.SocialID || row.ID || row.id, '');
      group[cooperation.type === 'mou' ? 'mouUrl' : 'websiteUrl'] = safeText(row.URL, '');
      cooperationRecords.set(cooperation.key, group);
    }

    const product = getFooterProductKey(row.Section);
    if (product === 'chat') legacyChatRecords.push(row);
    else if (product) productRecords.push(row);
  });
  const cooperationItems = Array.from(cooperationRecords.values()).sort((a, b) => a.position - b.position);
  productRecords.sort((a, b) => Number(a.Position || 0) - Number(b.Position || 0));

  panel.innerHTML = `
    <div class="max-w-4xl mx-auto space-y-5 animate-fade-in">
      <div class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div><p class="text-xs font-black uppercase tracking-widest text-blue-600">Website & Tampilan</p><h2 class="mt-1 text-2xl sm:text-3xl font-black text-slate-900">Footer Website</h2></div>
        <span class="text-xs font-bold text-slate-500">Data tersimpan pada Contact</span>
      </div>
      <form data-footer-editor data-record-id="${escapeHtml(contactRecordId)}" class="bg-white border border-slate-200 rounded-2xl p-4 sm:p-7 shadow-sm">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          ${fields.map(field => {
            const value = escapeHtml(safeText(contact[field.key], ''));
            const control = field.type === 'textarea'
              ? `<textarea data-footer-field="${field.key}" rows="3" class="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-500">${value}</textarea>`
              : `<input data-footer-field="${field.key}" type="${field.type}" value="${value}" class="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-blue-500">`;
            return `<label class="block text-xs font-bold text-slate-700">${field.label}${control}</label>`;
          }).join('')}
        </div>
        <div class="mt-6 flex justify-end">
          <button type="button" onclick="saveFooterSettings(this)" class="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-sm shadow-lg shadow-blue-600/20"><i class="fas fa-floppy-disk mr-2"></i>Simpan Footer</button>
        </div>
      </form>

      <form data-footer-cooperation-editor class="bg-white border border-slate-200 rounded-2xl p-4 sm:p-7 shadow-sm">
        <div class="mb-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div><h3 class="text-lg font-black text-slate-900">Kerjasama</h3><p class="mt-1 text-xs text-slate-500">Logo dan URL MoU/Situs Web perusahaan disimpan di spreadsheet Dynamic_Menu.</p></div>
          <button type="button" onclick="addFooterCooperationAdminRow()" class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-50 text-blue-700 font-bold text-xs hover:bg-blue-100"><i class="fas fa-plus"></i>Tambah Perusahaan</button>
        </div>
        <div id="footer-cooperation-admin-list" class="space-y-4">
          ${cooperationItems.map(buildFooterCooperationAdminRow).join('')}
        </div>
        <div class="mt-6 flex justify-end">
          <button type="button" onclick="saveFooterCooperations(this)" class="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-sm shadow-lg shadow-blue-600/20"><i class="fas fa-floppy-disk mr-2"></i>Simpan Kerjasama</button>
        </div>
      </form>

      <form data-footer-product-editor class="bg-white border border-slate-200 rounded-2xl p-4 sm:p-7 shadow-sm">
        <div class="mb-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div><h3 class="text-lg font-black text-slate-900">Produk &amp; Layanan</h3><p class="mt-1 text-xs text-slate-500">Tambahkan beberapa produk atau layanan. Nama, logo, dan tautan disimpan di spreadsheet Dynamic_Menu.</p></div>
          <button type="button" onclick="addFooterProductAdminRow()" class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-50 text-blue-700 font-bold text-xs hover:bg-blue-100"><i class="fas fa-plus"></i>Tambah Produk/Layanan</button>
        </div>
        <div id="footer-product-admin-list" class="space-y-4">
          ${productRecords.map(record => buildFooterProductAdminRow(record, menuIdField)).join('')}
        </div>
        <div class="hidden" aria-hidden="true">
          ${legacyChatRecords.map(row => {
            const id = safeText(row[menuIdField] || row.MenuID || row.SocialID || row.ID || row.id, '');
            return id ? `<input type="hidden" data-legacy-chat-id value="${escapeHtml(id)}">` : '';
          }).join('')}
        </div>
        <div class="mt-6 flex justify-end">
          <button type="button" onclick="saveFooterProducts(this)" class="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-sm shadow-lg shadow-blue-600/20"><i class="fas fa-floppy-disk mr-2"></i>Simpan Produk &amp; Layanan</button>
        </div>
      </form>

      <form data-footer-social-editor class="bg-white border border-slate-200 rounded-2xl p-4 sm:p-7 shadow-sm">
        <div class="mb-5">
          <h3 class="text-lg font-black text-slate-900">Tautan Follow</h3>
          <p class="mt-1 text-xs text-slate-500">Tautan disimpan di spreadsheet Dynamic_Menu. Isi URL publik untuk mengaktifkan kanal; kosongkan untuk menonaktifkannya.</p>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          ${FOOTER_SOCIAL_LINKS.map(item => {
            const record = socialRecords.get(item.key);
            const legacyUrl = item.contactKey ? contact[item.contactKey] : '';
            const value = escapeHtml(safeText(record ? record.URL : legacyUrl, ''));
            const menuId = escapeHtml(safeText(record?.[menuIdField] || record?.MenuID || record?.SocialID || record?.ID || record?.id, ''));
            return `<label class="block text-xs font-bold text-slate-700">${escapeHtml(item.label)}<input type="url" data-footer-social-key="${item.key}" data-menu-id="${menuId}" value="${value}" placeholder="https://" class="mt-1 w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-normal outline-none focus:border-blue-500"></label>`;
          }).join('')}
        </div>
        <div class="mt-6 flex justify-end">
          <button type="button" onclick="saveFooterSocialLinks(this)" class="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-sm shadow-lg shadow-blue-600/20"><i class="fas fa-floppy-disk mr-2"></i>Simpan Tautan Follow</button>
        </div>
      </form>
    </div>`;
}

async function saveFooterSettings(button) {
  const form = button?.closest('[data-footer-editor]');
  const recordId = form?.dataset.recordId;
  if (!form || !recordId) return showToast('ID Contact tidak ditemukan.', 'error');

  const data = { id: recordId };
  form.querySelectorAll('[data-footer-field]').forEach(field => {
    data[field.dataset.footerField] = field.value.trim();
  });

  toggleLoader(true);
  try {
    const result = await apiCall('POST', {
      action: 'update',
      sheet: 'Contact',
      user: currentUser?.UserID || 'System',
      data
    });

    if (result?.status !== 'success') {
      showToast(result?.message || 'Footer gagal disimpan.', 'error');
      return;
    }

    invalidateCache('Contact');
    showToast(result.message || 'Footer berhasil diperbarui.', 'success');
    await renderDynamicFooter();
  } catch (error) {
    showToast(error.message || 'Gagal menyimpan footer.', 'error');
  } finally {
    toggleLoader(false);
  }
}

async function saveFooterSocialLinks(button) {
  const form = button?.closest('[data-footer-social-editor]');
  if (!form) return showToast('Form tautan Follow tidak ditemukan.', 'error');

  const updates = [];
  for (const input of form.querySelectorAll('[data-footer-social-key]')) {
    const item = FOOTER_SOCIAL_LINKS.find(link => link.key === input.dataset.footerSocialKey);
    if (!item) continue;

    const rawUrl = input.value.trim();
    const url = safeUrl(rawUrl);
    if (rawUrl && !url) return showToast(`URL ${item.label} tidak valid.`, 'error');

    const menuId = input.dataset.menuId.trim();
    if (!menuId && !url) continue;

    updates.push({
      action: menuId ? 'update' : 'insert',
      data: {
        ...(menuId ? { id: menuId } : {}),
        Label: item.label,
        Section: `footer-social:${item.key}`,
        Icon: item.iconClass,
        URL: url,
        Position: String(FOOTER_SOCIAL_LINKS.indexOf(item) + 1),
        Status: url ? 'publish' : 'draft'
      }
    });
  }

  return persistFooterDynamicMenuRows(updates, 'Tautan Follow berhasil disimpan ke spreadsheet.', 'Belum ada tautan Follow untuk disimpan.');
}

async function saveFooterCooperations(button) {
  const form = button?.closest('[data-footer-cooperation-editor]');
  if (!form) return showToast('Form Kerjasama tidak ditemukan.', 'error');

  const updates = [];
  const usedKeys = new Set();
  const rows = Array.from(form.querySelectorAll('[data-footer-company-row]'));

  for (const [index, row] of rows.entries()) {
    const removed = row.dataset.removed === 'true';
    const name = removed ? '' : row.querySelector('[data-company-name]')?.value.trim() || '';
    const logoRaw = removed ? '' : row.querySelector('[data-company-logo]')?.value.trim() || '';
    const mouRaw = removed ? '' : row.querySelector('[data-company-mou]')?.value.trim() || '';
    const websiteRaw = removed ? '' : row.querySelector('[data-company-website]')?.value.trim() || '';
    const logoUrl = safeUrl(logoRaw);
    const mouUrl = safeUrl(mouRaw);
    const websiteUrl = safeUrl(websiteRaw);
    const mouId = row.dataset.mouId.trim();
    const websiteId = row.dataset.websiteId.trim();

    if (logoRaw && !logoUrl) return showToast(`URL logo ${name || 'perusahaan'} tidak valid.`, 'error');
    if (mouRaw && !mouUrl) return showToast(`URL Dokumen MoU ${name || 'perusahaan'} tidak valid.`, 'error');
    if (websiteRaw && !websiteUrl) return showToast(`URL situs web ${name || 'perusahaan'} tidak valid.`, 'error');
    if (!name && (logoUrl || mouUrl || websiteUrl)) return showToast('Nama perusahaan wajib diisi.', 'error');
    if (!name && !logoUrl && !mouUrl && !websiteUrl && !mouId && !websiteId) continue;

    const key = row.dataset.companyKey || makeFooterCompanyKey(name) || `company-${Date.now()}-${index + 1}`;
    if (!key && (mouId || websiteId)) return showToast('Nama perusahaan lama tidak valid. Masukkan nama baru.', 'error');
    if (!key && (mouUrl || websiteUrl)) return showToast('Isi nama perusahaan terlebih dahulu.', 'error');
    if (!removed && key && usedKeys.has(key)) return showToast('Nama perusahaan harus unik di daftar Kerjasama.', 'error');
    if (!removed && key) usedKeys.add(key);

    const companyRows = [
      { type: 'mou', menuId: mouId, url: mouUrl },
      { type: 'website', menuId: websiteId, url: websiteUrl }
    ];
    companyRows.forEach(item => {
      if (removed) {
        if (item.menuId) updates.push({ action: 'update', data: { id: item.menuId, Status: 'draft' } });
        return;
      }
      if (!item.menuId && !item.url) return;
      updates.push({
        action: item.menuId ? 'update' : 'insert',
        data: {
          ...(item.menuId ? { id: item.menuId } : {}),
          Label: name,
          Section: `footer-cooperation:${key}:${item.type}`,
          Icon: logoUrl,
          URL: item.url,
          Position: String(index + 1),
          Status: name && item.url ? 'publish' : 'draft'
        }
      });
    });
  }

  return persistFooterDynamicMenuRows(updates, 'Data Kerjasama berhasil disimpan ke spreadsheet.', 'Belum ada perubahan data Kerjasama.');
}

async function saveFooterProducts(button) {
  const form = button?.closest('[data-footer-product-editor]');
  if (!form) return showToast('Form Produk & Layanan tidak ditemukan.', 'error');

  const updates = [];
  const usedKeys = new Set();
  const rows = Array.from(form.querySelectorAll('[data-footer-product-row]'));
  const newKeyPrefix = `product-${Date.now().toString(36)}`;

  for (const [index, row] of rows.entries()) {
    const menuId = row.dataset.menuId.trim();
    if (row.dataset.removed === 'true') {
      if (menuId) updates.push({ action: 'update', data: { id: menuId, Status: 'draft' } });
      continue;
    }

    const name = row.querySelector('[data-product-name]')?.value.trim() || '';
    const urlRaw = row.querySelector('[data-product-url]')?.value.trim() || '';
    const url = safeUrl(urlRaw);
    const iconRaw = row.querySelector('[data-product-icon]')?.value.trim() || '';
    const iconUrl = safeUrl(iconRaw);
    const enabled = Boolean(row.querySelector('[data-product-enabled]')?.checked);

    if (urlRaw && !url) return showToast(`URL ${name || 'Produk/Layanan'} tidak valid.`, 'error');
    if (iconRaw && !iconUrl && !/^[a-z0-9\s-]+$/i.test(iconRaw)) {
      return showToast(`Logo ${name || 'Produk/Layanan'} harus berupa kelas ikon atau URL gambar.`, 'error');
    }
    if (!name && (url || iconRaw)) return showToast('Nama Produk/Layanan wajib diisi.', 'error');
    if (enabled && !name) return showToast('Isi nama Produk/Layanan sebelum menampilkannya.', 'error');
    if (enabled && !url) return showToast(`Isi URL ${name || 'Produk/Layanan'} sebelum menampilkannya.`, 'error');
    if (!menuId && !name && !url && !iconRaw) continue;

    let key = row.dataset.productKey.trim();
    if (!key) {
      key = `${newKeyPrefix}-${index + 1}`;
      while (usedKeys.has(key)) key = `${key}-${index + 1}`;
    }
    usedKeys.add(key);

    updates.push({
      action: menuId ? 'update' : 'insert',
      data: {
        ...(menuId ? { id: menuId } : {}),
        Label: name,
        Section: `footer-product:${key}`,
        Icon: iconUrl || iconRaw,
        URL: url,
        Position: String(index + 1),
        Status: enabled && name && url ? 'publish' : 'draft'
      }
    });
  }

  form.querySelectorAll('[data-legacy-chat-id]').forEach(input => {
    const id = input.value.trim();
    if (id) updates.push({ action: 'update', data: { id, Status: 'draft' } });
  });

  return persistFooterDynamicMenuRows(updates, 'Produk & Layanan berhasil disimpan ke spreadsheet.', 'Belum ada perubahan Produk & Layanan.');
}

async function persistFooterDynamicMenuRows(updates, successMessage, emptyMessage) {
  if (!updates.length) return showToast(emptyMessage, 'warning');

  toggleLoader(true);
  try {
    for (const update of updates) {
      const result = await apiCall('POST', {
        action: update.action,
        sheet: 'Dynamic_Menu',
        user: currentUser?.UserID || 'System',
        data: update.data
      });
      if (result?.status !== 'success') {
        throw new Error(result?.message || 'Data footer gagal disimpan.');
      }
    }

    invalidateCache('Dynamic_Menu');
    await getCachedData('Dynamic_Menu', true);
    await Promise.all([renderDynamicMenu(), renderDynamicFooter()]);
    await loadAdminModule('Footer', true);
    showToast(successMessage, 'success');
    return true;
  } catch (error) {
    invalidateCache('Dynamic_Menu');
    await loadAdminModule('Footer', true);
    showToast(error.message || 'Gagal menyimpan data footer.', 'error');
    return false;
  } finally {
    toggleLoader(false);
  }
}

/* ================================================================
   ADMIN TABLE
   ================================================================ */
function renderAdminTable(
  headers,
  rows
) {

  const thead =
    document.getElementById(
      'admin-thead'
    );

  const tbody =
    document.getElementById(
      'admin-tbody'
    );

  thead.innerHTML = '';
  tbody.innerHTML = '';

  if (!headers.length) {

    tbody.innerHTML =
      '<tr><td class="empty-state">Sheet belum memiliki header.</td></tr>';

    return;
  }

  thead.innerHTML =
    '<tr>' +
    headers
      .map(
        x =>
          `<th class="px-5 py-4 text-xs font-black text-slate-500 uppercase tracking-wider whitespace-nowrap">
            ${escapeHtml(
              x.replace(
                /_/g,
                ' '
              )
            )}
          </th>`
      )
      .join('') +
    '<th class="px-5 py-4 text-xs font-black text-slate-500 uppercase sticky right-0 bg-slate-50">Aksi</th>' +
    '</tr>';

  if (!rows.length) {

    tbody.innerHTML =
      `<tr>
        <td
          colspan="${headers.length + 1}"
          class="empty-state"
        >
          Belum ada data di tabel ini.
        </td>
      </tr>`;

    return;
  }

  tbody.innerHTML =
    rows
      .map(
        row => {

          const rawId = String(row[headers[0]] || '');
          const safeRowId = escapeHtml(rawId);
          const statusNorm = String(row.Status || '').trim().toLowerCase();
          const trash = statusNorm === 'trash';

          const cells =
            headers
              .map(
                c => {

                  let v =
                    row[c];

                  if (
                    v == null ||
                    v === ''
                  ) {
                    v = '-';
                  }

                  if (
                    c === 'Status'
                  ) {
                    const normalizedStatus = String(v).trim().toLowerCase();
                    const cls =
                      (
                        normalizedStatus === 'publish' ||
                        normalizedStatus === 'published' ||
                        normalizedStatus === 'active'
                      )
                        ? 'bg-emerald-100 text-emerald-700'
                        : (
                            normalizedStatus === 'trash'
                          )
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-700';

                    return `
                      <td class="px-5 py-4 text-sm border-b whitespace-nowrap">

                        <span class="px-3 py-1 text-xs font-bold rounded-full ${cls}">
                          ${escapeHtml(v)}
                        </span>

                      </td>
                    `;
                  }

                  if (
                    c ===
                    'PasswordHash'
                  ) {
                    v =
                      '••••••••';
                  }

                  if (
                    typeof v ===
                      'string' &&
                    v.startsWith(
                      'data:image'
                    )
                  ) {

                    return `
                      <td class="px-5 py-4 border-b">

                        <img
                          src="${escapeHtml(v)}"
                          class="h-10 w-10 object-cover rounded-lg border"
                        >

                      </td>
                    `;
                  }

                  let t =
                    String(v);

                  if (
                    t.length > 60
                  ) {
                    t =
                      t.slice(
                        0,
                        60
                      ) +
                      '...';
                  }

                  return `
                    <td class="px-5 py-4 text-sm text-slate-600 border-b whitespace-nowrap">
                      ${escapeHtml(t)}
                    </td>
                  `;
                }
              )
              .join('');

          let act;

          if (trash) {

            act =
              `<button
                type="button"
                data-row-id="${safeRowId}"
                onclick="actionData(this.dataset.rowId,'restore')"
                class="table-action-btn text-emerald-600 font-bold text-xs bg-emerald-50 px-3 py-1.5 rounded-lg"
              >
                Restore
              </button>`;

          } else {

            act =
              `<div class="flex justify-end gap-2">

                <button
                  type="button"
                  data-row-id="${safeRowId}"
                  onclick="openEditById(this.dataset.rowId)"
                  class="table-action-btn text-blue-600 font-bold text-xs bg-blue-50 px-3 py-1.5 rounded-lg"
                >
                  Edit
                </button>

                <button
                  type="button"
                  data-row-id="${safeRowId}"
                  onclick="actionData(this.dataset.rowId,'softDelete')"
                  class="table-action-btn text-rose-600 font-bold text-xs bg-rose-50 px-3 py-1.5 rounded-lg"
                >
                  Hapus
                </button>

              </div>`;
          }

          return `
            <tr class="hover:bg-blue-50/50 bg-white">

              ${cells}

              <td class="px-5 py-4 text-right border-b sticky right-0 bg-white">
                ${act}
              </td>

            </tr>
          `;
        }
      )
      .join('');
}

function openEditById(
  id
) {

  const c =
    memoryCache[
      activeModule
    ];

  if (!c) return;

  const r =
    c.data.find(
      x =>
        String(
          x[
            c.headers[0]
          ]
        ) ===
        String(id)
    );

  if (r) {

    openModalInput(
      r
    );

  } else {

    showToast(
      'Data tidak ditemukan.',
      'error'
    );
  }
}

/* ================================================================
   ACTION DATA (HAPUS/EDIT DENGAN UPDATE INSTAN & SINKRONISASI PUBLIK)
   ================================================================ */
async function actionData(id, actionType) {
  if (!confirm(actionType === 'softDelete' ? 'Pindahkan data ini ke tempat sampah?' : 'Pulihkan data ini?')) return;
  const moduleName = activeModule;
  toggleLoader(true);
  try {
    const r = await apiCall('POST', {
      action: actionType,
      sheet: moduleName,
      user: currentUser ? currentUser.UserID : 'System',
      data: { id: String(id) } // Pastikan ID dikirim sebagai string murni
    });
    
    if (r.status === 'success') {
      showToast(r.message || 'Aksi berhasil dilakukan!', 'success');
      
      // Hapus Cache Modul Ini Secara Paksa
      invalidateCache(moduleName);
      if (activeModule === moduleName) await loadAdminModule(moduleName, true);
      await refreshWebsiteAfterAdminChange(moduleName);
    } else {
      showToast(r.message || 'Gagal menghapus data di server.', 'error');
    }
  } catch (error) {
    showToast(error.message || 'Gagal memproses data di server.', 'error');
  } finally {
    toggleLoader(false);
  }
}

/* ================================================================
   WINDOW LOAD (TAHAN TOMBOL SPLASH SEBELUM DATA SIAP)
   ================================================================ */
/* ================================================================
   1. PENJAGA INSTAN (MENGUNCI TOMBOL SEJAK AWAL HTML DIBACA)
   ================================================================ */
const splashObserver = new MutationObserver((mutations, obs) => {
    const btn = document.querySelector('button[onclick="skipSplash()"]');
    if (btn && !btn.disabled) {
        btn.disabled = true; // Kunci tombol 100% instan
      const buttonText = btn.querySelector('#splash-button-text');
      const buttonIcon = btn.querySelector('#splash-button-icon');
      if (buttonText) buttonText.textContent = 'Menyiapkan...';
      if (buttonIcon) buttonIcon.className = 'fas fa-circle-notch fa-spin text-xs';
        btn.className = 'mt-6 bg-slate-200 text-slate-400 border border-slate-300 px-8 py-3.5 rounded-full font-bold flex items-center justify-center gap-2 mx-auto w-full sm:w-auto cursor-not-allowed transition-all';
        obs.disconnect(); // Hentikan pantauan setelah tombol berhasil dikunci
    }
});
splashObserver.observe(document, { childList: true, subtree: true });

/* ================================================================
   2. STARTUP CEPAT (JALAN TANPA MENUNGGU GAMBAR LOADING)
   ================================================================ */
document.addEventListener('DOMContentLoaded', async () => {
    splashObserver.disconnect(); // Matikan observer berjaga-jaga

    if (authSessionToken) {
        try {
            const session = await apiCall({ action: 'restoreSession' });
            if (session.authenticated && session.user) {
                currentUser = session.user;
            } else {
                authSessionToken = '';
                sessionStorage.removeItem('zexraps_auth_session');
                sessionStorage.removeItem('zexraps_auth_user_id');
            }
        } catch (error) {
            authSessionToken = '';
            sessionStorage.removeItem('zexraps_auth_session');
            sessionStorage.removeItem('zexraps_auth_user_id');
            console.warn('Sesi Apps Script belum dapat dipulihkan:', error);
        }
    }

    history.replaceState({ view: 'attendance', section: null }, '', '');
    renderView('attendance', null);
    if (typeof startSplashTimer === 'function') startSplashTimer();

    // Tarik data Web Branding dari Server secepat mungkin (tanpa nunggu gambar loading)
    try {
        const res = await getCachedData('Web_Branding', true);
        if (res && res.data && res.data.length > 0) {
            if (typeof applyWebBranding === 'function') applyWebBranding(res.data);
        } else {
            unlockSplashButton();
        }
    } catch (err) {
        unlockSplashButton();
    }
}, { once: true });

// Fungsi untuk membuka kembali tombol splash setelah Web Branding dimuat atau saat fallback
function unlockSplashButton(customText = '') {
    const btn = document.querySelector('button[onclick="skipSplash()"]');
    if (!btn) return;

    const labelText = safeText(customText, 'Mulai Isi Buku Tamu');
    btn.disabled = false;
    btn.className = 'w-full sm:w-auto bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold px-9 py-4 rounded-2xl text-sm shadow-xl shadow-blue-600/30 transition-all hover:scale-105 active:scale-95 flex items-center justify-center gap-3 border border-white/20 cursor-pointer';
    btn.innerHTML = `<span id="splash-button-text">${escapeHtml(labelText)}</span><i id="splash-button-icon" class="fas fa-arrow-right text-xs"></i>`;
}

/* ================================================================
   FITUR LOGIN, REGISTRASI, PASSWORD, KAMERA WAJAH, RECOVERY
   ================================================================ */

