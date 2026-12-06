let memoryCache = {};
let currentUser = null;
const GUEST_SESSION_KEY = 'zexraps_guest_session';
let currentGuest = (() => {
    try {
        return JSON.parse(sessionStorage.getItem(GUEST_SESSION_KEY) || 'null');
    } catch (error) {
        return null;
    }
})();
let authSessionToken = sessionStorage.getItem('zexraps_auth_session') || '';
let pendingProtectedDocumentsAccess = false;
let pendingPublicProfileAccess = false;
let pendingContentAction = null;
let recoverySessionToken = '';
let activeModule = 'Portfolio';
let activeAdminSection = 'home';
let adminVisitorPreviewRecords = [];
let adminAuthPreviewOpen = false;
let editingId = null;
let editingRow = null;
let currentType = null;
let countdownTimer = null;
let isNavigatingHistory = false;
let currentPublicSection = 'home';
let activePopupStorageKey = '';
let faceCaptureTransitioning = false;

// VARIABEL OTP & TIMER
let otpTimerInterval = null;
let otpExpiresAt = null;
let splashAutoTimer = null;

/* ================================================================
   FACE DETECTION / AUTO CAPTURE
   ================================================================ */
let faceDetectionReady = false;
let faceDetectionTimer = null;
let faceStableCount = 0;
let faceAutoCaptureRunning = false;

const FACE_MODEL_URL =
    'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@0.22.2/weights';

const PUBLIC_CORE_MENU_ITEMS = [
  { key: 'home', label: 'Home', icon: 'fa-house', position: 1 },
  { key: 'portfolio', label: 'Portfolio dan Career', icon: 'fa-briefcase', position: 2 },
  { key: 'documents', label: 'CV & Lamaran Kerja', icon: 'fa-file-lines', position: 3 },
  { key: 'gallery', label: 'Gallery', icon: 'fa-images', position: 4 },
  { key: 'blog', label: 'Blog', icon: 'fa-newspaper', position: 5 },
  { key: 'profile', label: 'Profil', icon: 'fa-user', position: 6 }
];
const PUBLIC_CORE_MENU_ALIASES = {
  home: 'home',
  portfolio: 'portfolio',
  portfoliodancareer: 'portfolio',
  career: 'portfolio',
  documents: 'documents',
  cv: 'documents',
  'cv&lamarankerja': 'documents',
  cvdanlamarankerja: 'documents',
  gallery: 'gallery',
  blog: 'blog',
  profile: 'profile',
  profil: 'profile'
};

const ADMIN_BOTTOM_SECTIONS = [
  { id: 'home', label: 'Dashboard Utama', icon: 'fa-chart-pie' },
  { id: 'interactions', label: 'Interaksi', icon: 'fa-comments' },
  { id: 'public', label: 'Dashboard Publik', icon: 'fa-globe' },
  { id: 'visitors', label: 'Dashboard Visitors', icon: 'fa-users' },
  { id: 'admin', label: 'Dashboard Admin', icon: 'fa-gear' }
];

const ADMIN_SECTION_GROUPS = {
  interactions: {
    title: 'Interaksi',
    description: 'Kelola percakapan, pemberitahuan, newsletter, dan aktivitas Visitor.',
    groups: [{ title: 'Pesan & Aktivitas', items: [
      { label: 'Chat', description: 'Kirim, ubah, dan hapus pesan percakapan.', icon: 'fa-comments', sheet: 'Live_Chat', crud: false, capability: 'Kirim · Ubah · Hapus pesan' },
      { label: 'Notification', description: 'Tambah, ubah, dan hapus pemberitahuan.', icon: 'fa-bell', sheet: 'Notifications' },
      { label: 'Newsletter', description: 'Kelola data dan pesan newsletter.', icon: 'fa-envelope-open-text', sheet: 'Newsletter' },
      { label: 'Bookmark Visitor', description: 'Kelola item yang disimpan oleh Visitor.', icon: 'fa-bookmark', sheet: 'Bookmarks' }
    ] }]
  },
  public: {
    title: 'Dashboard Publik',
    description: 'Kelola seluruh konten, navigasi, tampilan, dan bagian footer website.',
    groups: [
      { title: 'Manajemen Konten', items: [
        { label: 'Home', description: 'Tambah, ubah, dan hapus konten halaman Home.', icon: 'fa-house', sheet: 'Home' },
        { label: 'Portofolio', description: 'Kelola item portofolio profesional.', icon: 'fa-briefcase', sheet: 'Portfolio' },
        { label: 'Career', description: 'Kelola riwayat dan perjalanan karier.', icon: 'fa-briefcase-clock', sheet: 'Career_Timeline' },
        { label: 'CV & Lamaran Kerja', description: 'Kelola dokumen profesional yang ditampilkan.', icon: 'fa-file-lines', sheet: 'Documents' },
        { label: 'Gallery', description: 'Kelola foto dan media galeri.', icon: 'fa-images', sheet: 'Gallery' },
        { label: 'Blog', description: 'Kelola artikel dan publikasi website.', icon: 'fa-newspaper', sheet: 'Blog' },
        { label: 'Profil', description: 'Kelola informasi profil publik website.', icon: 'fa-user', sheet: 'Profile' }
      ] },
      { title: 'Identitas & Tampilan Website', items: [
        { label: 'Logo & Nama Website', description: 'Kelola logo, nama, favicon, dan pengaturan branding.', icon: 'fa-palette', sheet: 'Web_Branding' },
        { label: 'Font Website', description: 'Kelola pengaturan font website yang tersedia.', icon: 'fa-font', sheet: 'Web_Branding' },
        { label: 'Banner Website', description: 'Tambah, ubah, dan hapus banner publik.', icon: 'fa-image', sheet: 'Banners' },
        { label: 'Pop-up Website', description: 'Kelola pop-up dan pengumuman publik.', icon: 'fa-window-restore', sheet: 'Popups' }
      ] },
      { title: 'Footer Atas', items: [
        { label: 'Fitur Reload', description: 'Muat ulang data terbaru dari server.', icon: 'fa-rotate', action: 'refresh' },
        { label: 'Taskbar Menu', description: 'Tambah, ubah, dan hapus item navigasi website.', icon: 'fa-bars', sheet: 'Dynamic_Menu' },
        { label: 'Kelola Pusat Bantuan', description: 'Tambah, ubah, dan hapus panduan website.', icon: 'fa-circle-question', sheet: 'Bantuan' },
        { label: 'Pratinjau Pusat Bantuan', description: 'Lihat tampilan pusat bantuan bagi pengguna.', icon: 'fa-book-open', action: 'help' },
        { label: 'Login & Registrasi', description: 'Pratinjau portal akses Visitor.', icon: 'fa-right-to-bracket', action: 'auth', capability: 'Pratinjau portal' }
      ] },
      { title: 'Footer Bawah', description: 'Copyright ditampilkan otomatis pada footer website.', items: [
        { label: 'Judul & Deskripsi Website', description: 'Kelola judul dan deskripsi yang tampil di footer.', icon: 'fa-heading', sheet: 'Home' },
        { label: 'Contact', description: 'Kelola informasi kontak website.', icon: 'fa-address-card', sheet: 'Contact' },
        { label: 'Kerjasama, Produk & Follow', description: 'Kelola logo kerjasama, produk, layanan, dan tautan Follow.', icon: 'fa-handshake', sheet: 'Footer', capability: 'Tambah · Ubah · Hapus' },
        { label: 'Privacy Policy', description: 'Kelola isi kebijakan privasi.', icon: 'fa-shield-halved', sheet: 'Privacy_Policy' },
        { label: 'Terms & Conditions', description: 'Kelola isi syarat dan ketentuan.', icon: 'fa-scale-balanced', sheet: 'Terms_Conditions' }
      ] }
    ]
  },
  admin: {
    title: 'Dashboard Admin',
    description: 'Kelola pengaturan website dan data sistem.',
    groups: [
      { title: 'Pengaturan Website', items: [
        { label: 'Kendali Buku Tamu', description: 'Atur status operasi atau mode pemeliharaan.', icon: 'fa-book-open', action: 'guestbook' }
      ] },
      { title: 'Pengaturan Umum', items: [
        { label: 'Flash Sebelum Buku Tamu', description: 'Atur tampilan awal dan kendali buku tamu website.', icon: 'fa-bolt', sheet: 'Web_Branding' },
        { label: 'Font Website', description: 'Atur font dan tampilan teks website.', icon: 'fa-font', sheet: 'Web_Branding' }
      ] },
      { title: 'Database', items: [
        { label: 'System Logs', description: 'Kelola data catatan aktivitas sistem.', icon: 'fa-list-check', sheet: 'System_Logs' },
        { label: 'Visitor Attendance', description: 'Kelola data buku tamu.', icon: 'fa-clipboard-user', sheet: 'Visitor_Attendance' },
        { label: 'Users', description: 'Kelola data akun Visitor.', icon: 'fa-users', sheet: 'Users' },
        { label: 'Persetujuan Legal', description: 'Kelola data persetujuan pengunjung.', icon: 'fa-file-signature', sheet: 'Visitor_Consents' },
        { label: 'Analytics', description: 'Kelola data analitik website.', icon: 'fa-chart-line', sheet: 'Analytics' }
      ] }
    ]
  }
};

const FOOTER_SOCIAL_LINKS = [
  { key: 'blogger', label: 'Blogger', iconClass: 'fab fa-blogger-b', brandColor: '#ff5722' },
  { key: 'facebook', label: 'Facebook', contactKey: 'Facebook_URL', iconClass: 'fab fa-facebook-f', brandColor: '#1877f2' },
  { key: 'github', label: 'GitHub', contactKey: 'GitHub_URL', iconClass: 'fab fa-github', brandColor: '#181717' },
  { key: 'instagram', label: 'Instagram', contactKey: 'Instagram_URL', iconClass: 'fab fa-instagram', brandColor: '#e4405f' },
  { key: 'lemon8', label: 'Lemon8', iconClass: 'fas fa-lemon', brandColor: '#FFF44F' },
  { key: 'linkedin', label: 'LinkedIn', contactKey: 'LinkedIn_URL', iconClass: 'fab fa-linkedin-in', brandColor: '#0a66c2' },
  { key: 'linktree', label: 'Linktree', iconClass: 'fas fa-tree', brandColor: '#43e55e' },
  { key: 'telegram_channel', label: 'Channel Telegram', iconClass: 'fab fa-telegram', brandColor: '#26a5e4' },
  { key: 'threads', label: 'Threads', iconClass: 'fab fa-threads', brandColor: '#111111' },
  { key: 'tiktok', label: 'TikTok', iconClass: 'fab fa-tiktok', brandColor: '#010101' },
  { key: 'vk', label: 'VK', iconClass: 'fab fa-vk', brandColor: '#0077ff' },
  { key: 'whatsapp_channel', label: 'Saluran WhatsApp', iconClass: 'fab fa-whatsapp', brandColor: '#25d366' },
  { key: 'x', label: 'X', iconClass: 'fab fa-x-twitter', brandColor: '#111111' },
  { key: 'youtube', label: 'YouTube', contactKey: 'YouTube_URL', iconClass: 'fab fa-youtube', brandColor: '#ff0033' }
];

function getFooterSocialKey(section) {
  const value = String(section || '').trim().toLowerCase();
  const prefix = 'footer-social:';
  return value.startsWith(prefix) ? value.slice(prefix.length).trim() : '';
}

function getFooterCooperationParts(section) {
  const match = String(section || '').trim().toLowerCase().match(/^footer-cooperation:([^:]+):(mou|website)$/);
  return match ? { key: match[1], type: match[2] } : null;
}

function getFooterProductKey(section) {
  const value = String(section || '').trim().toLowerCase();
  const prefix = 'footer-product:';
  return value.startsWith(prefix) ? value.slice(prefix.length).trim() : '';
}

function isFooterMenuSection(section) {
  return Boolean(
    getFooterSocialKey(section) ||
    getFooterCooperationParts(section) ||
    getFooterProductKey(section)
  );
}

function normalizeDynamicMenuSection(section) {
  return String(section || '').trim().toLowerCase().replace(/[\s_]+/g, '');
}

function getPublicCoreMenuKey(section) {
  return PUBLIC_CORE_MENU_ALIASES[normalizeDynamicMenuSection(section)] || '';
}

function isFooterRecordActive(record) {
  const status = String(record?.Status || '').trim().toLowerCase();
  return !status || status === 'publish' || status === 'active';
}

function isRecordPublished(record) {
  const status = String(record?.Status || '').trim().toLowerCase();
  return !status || ['publish', 'published', 'active'].includes(status);
}

function isVisitorAccountRecord(record) {
  return String(record?.Role || '').trim().toLowerCase() !== 'superadmin';
}

async function fetchJsonWithTimeout(url, timeoutMs = 3000) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const response = await fetch(url, controller ? { signal: controller.signal } : {});
    return await response.json();
  } finally {
    if (timer) window.clearTimeout(timer);
  }
}

function makeFooterCompanyKey(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getFooterCooperationGroups(rows = []) {
  const groups = new Map();
  (rows || []).forEach(row => {
    const parts = getFooterCooperationParts(row.Section);
    if (!parts || !isFooterRecordActive(row)) return;
    const url = safeUrl(row.URL);
    if (!url) return;

    const group = groups.get(parts.key) || {
      key: parts.key,
      name: safeText(row.Label, 'Perusahaan'),
      logoUrl: safeImageUrl(row.Icon),
      position: Number(row.Position || 0),
      mouUrl: '',
      websiteUrl: ''
    };
    group.name = safeText(row.Label, group.name);
    group.logoUrl = safeImageUrl(row.Icon) || group.logoUrl;
    group.position = Math.min(group.position || Number(row.Position || 0), Number(row.Position || 0));
    group[parts.type === 'mou' ? 'mouUrl' : 'websiteUrl'] = url;
    groups.set(parts.key, group);
  });
  return Array.from(groups.values()).sort((a, b) => a.position - b.position);
}

let pendingRequests = {};
let loaderCount = 0;
let cacheTimestamps = {}; // Tambahan untuk anti-stuck realtime
let toastDismissTimer = null;

const CACHE_DURATION_MS = 60 * 1000;

async function getCachedData(collectionName, forceRefresh = false) {
  const key = String(collectionName || '').trim();
  if (!key) throw new Error('Nama koleksi wajib diisi.');

  const cached = memoryCache[key];
  if (!forceRefresh && cached && Date.now() - (cacheTimestamps[key] || 0) < CACHE_DURATION_MS) {
    return cached;
  }
  if (pendingRequests[key] && !forceRefresh) return pendingRequests[key];

  let request;
  request = apiCall({ action: 'getData', sheet: key })
    .then(result => {
      const value = {
        status: result.status,
        headers: result.headers || [],
        data: Array.isArray(result.data) ? result.data : []
      };
      if (pendingRequests[key] === request) {
        memoryCache[key] = value;
        cacheTimestamps[key] = Date.now();
      }
      return value;
    })
    .finally(() => {
      if (pendingRequests[key] === request) delete pendingRequests[key];
    });
  pendingRequests[key] = request;

  return request;
}

function invalidateCache(collectionName) {
  if (!collectionName) {
    memoryCache = {};
    cacheTimestamps = {};
    pendingRequests = {};
    return;
  }
  const aliases = {
    Home: ['Home', 'Site_Profile', 'Profile', 'Contact'],
    Site_Profile: ['Home', 'Site_Profile', 'Profile', 'Contact'],
    Profile: ['Home', 'Site_Profile', 'Profile', 'Contact'],
    Contact: ['Home', 'Site_Profile', 'Profile', 'Contact'],
    Dynamic_Menu: ['Dynamic_Menu', 'Social_Links'],
    Social_Links: ['Dynamic_Menu', 'Social_Links'],
    Bantuan: ['Bantuan', 'Help_Legal'],
    Help_Legal: ['Bantuan', 'Help_Legal'],
    Privacy_Policy: ['Privacy_Policy', 'Help_Legal'],
    Terms_Conditions: ['Terms_Conditions', 'Help_Legal'],
    Visitor_Consents: ['Visitor_Consents', 'System_Logs'],
    System_Logs: ['Visitor_Consents', 'System_Logs']
  };
  (aliases[collectionName] || [collectionName]).forEach(key => {
    delete memoryCache[key];
    delete cacheTimestamps[key];
    delete pendingRequests[key];
  });
}

function toggleLoader(show) {
  const loader = document.getElementById('loader');
  if (!loader) return;
  loaderCount = show ? loaderCount + 1 : Math.max(0, loaderCount - 1);
  loader.classList.toggle('hidden', loaderCount === 0);
}

function showToast(message, type = 'info') {
  const toast = document.getElementById('toast');
  const text = document.getElementById('toastText');
  const icon = document.getElementById('toastIcon');
  if (!toast || !text || !icon) return;

  const normalizedType = ['success', 'warning', 'error'].includes(String(type).toLowerCase())
    ? String(type).toLowerCase()
    : 'info';
  const icons = {
    success: 'fas fa-circle-check',
    warning: 'fas fa-triangle-exclamation',
    error: 'fas fa-circle-xmark',
    info: 'fas fa-circle-info'
  };
  text.textContent = String(message || '');
  icon.className = `text-xl ${icons[normalizedType]}`;
  toast.classList.remove('toast-success', 'toast-warning', 'toast-error', 'toast-info');
  toast.classList.add(`toast-${normalizedType}`, 'show');
  toast.setAttribute('role', normalizedType === 'error' ? 'alert' : 'status');
  window.clearTimeout(toastDismissTimer);
  toastDismissTimer = window.setTimeout(() => toast.classList.remove('show'), 3500);
}

/* ================================================================
   CONTROLLER SPLASH (PENGARAH RUTE SETELAH KLIK TOMBOL)
   ================================================================ */
function skipSplash() {
  if (splashAutoTimer) clearInterval(splashAutoTimer);
  const splash = document.getElementById('splash-screen');
  if (splash) splash.classList.add('hidden');

  let isClosed = false;
  if (memoryCache['Web_Branding'] && memoryCache['Web_Branding'].data) {
      const settings = memoryCache['Web_Branding'].data.find(isRecordPublished) || memoryCache['Web_Branding'].data[0];
      const stat = String(settings?.Guestbook_Status || 'Open').trim().toLowerCase();
      if (['close', 'closed', 'tutup', 'maintenance'].includes(stat)) isClosed = true;
  }

  if (isClosed) {
      // 1. LOMPAT KE PUBLIK 100% (Lewati Buku Tamu)
      navigateTo('public', 'home', true);
      
      // 2. MUNCULKAN TOMBOL BUKU TAMU RAHASIA (Agar Anda tidak terkunci)
      if (!document.getElementById('btn-book-secret')) {
           const btn = document.createElement('button');
           btn.id = 'btn-book-secret';
           btn.innerHTML = '<i class="fas fa-user-shield"></i> Buku Tamu';
           btn.className = 'fixed bottom-6 right-6 bg-slate-900/90 backdrop-blur-md text-white px-5 py-3 rounded-full text-xs font-bold shadow-2xl z-[99999] hover:bg-blue-600 transition-all border border-slate-700 animate-fade-in';
           btn.onclick = () => {
                navigateTo('attendance', null, true);
                setTimeout(() => {
                    const form = document.getElementById('guest-form-card');
                    if (form) form.classList.remove('hidden');
                    if (typeof showAuthPanel === 'function') showAuthPanel('login');
                }, 100);
           };
           document.body.appendChild(btn);
      }
  } else {
      // BUKU TAMU BUKA NORMAL (Munculkan Form Buku Tamu)
      const form = document.getElementById('guest-form-card');
      if (form) form.classList.remove('hidden');
      
      const secretBtn = document.getElementById('btn-book-secret');
      if (secretBtn) secretBtn.remove();
  }
}

/* ================================================================
   WEB BRANDING (UPDATE STATUS LIVE)
   ================================================================ */
function applyWebBranding(data) {
  if (!data || data.length === 0) {
    if (typeof unlockSplashButton === 'function') unlockSplashButton();
    return;
  }
  const activeSettings = data.find(isRecordPublished) || data[0];

  const siteName = safeText(activeSettings.Site_Name, '');
  if (siteName) {
    document.title = siteName;
    document.querySelectorAll('.site-name').forEach(element => { element.textContent = siteName; });
    const splashSiteName = document.getElementById('splash-site-name');
    if (splashSiteName) splashSiteName.textContent = siteName;
  }

  const splashPrefix = safeText(activeSettings.Splash_Title || activeSettings.Welcome_Title, '');
  const splashDescription = safeText(activeSettings.Splash_Description || activeSettings.Welcome_Description, '');
  const splashBadgeText = safeText(activeSettings.Splash_Badge_Text, '');
  const splashStatusText = safeText(activeSettings.Splash_Status_Text, '');
  const splashHeadingElement = document.getElementById('splash-heading-prefix');
  const splashDescriptionElement = document.getElementById('splash-description');
  const splashBadgeElement = document.getElementById('splash-badge-text');
  const splashStatusElement = document.getElementById('splash-status-text');
  if (splashPrefix && splashHeadingElement) splashHeadingElement.textContent = splashPrefix;
  if (splashDescription && splashDescriptionElement) splashDescriptionElement.textContent = splashDescription;
  if (splashBadgeText && splashBadgeElement) splashBadgeElement.textContent = splashBadgeText;
  if (splashStatusText && splashStatusElement) splashStatusElement.textContent = splashStatusText;

  const fontFamily = safeText(activeSettings.Font_Family || activeSettings.Font_Name || activeSettings.FontFamily, '');
  if (fontFamily && /^[a-z0-9 ,'-]+$/i.test(fontFamily)) {
    document.body.style.fontFamily = `"${fontFamily.replace(/"/g, '')}", sans-serif`;
  }
  const fontUrl = safeUrl(activeSettings.Font_URL || activeSettings.Google_Font_URL || activeSettings.Font_Link);
  let fontStylesheet = document.getElementById('dynamic-font-stylesheet');
  if (fontUrl) {
    if (!fontStylesheet) {
      fontStylesheet = document.createElement('link');
      fontStylesheet.id = 'dynamic-font-stylesheet';
      fontStylesheet.rel = 'stylesheet';
      document.head.appendChild(fontStylesheet);
    }
    fontStylesheet.href = fontUrl;
  }
  const faviconUrl = safeImageUrl(activeSettings.Favicon_URL);
  if (faviconUrl) {
     let favicon = document.getElementById('dynamic-favicon');
     if (favicon) { favicon.href = faviconUrl; }
     else {
        favicon = document.createElement('link');
        favicon.id = 'dynamic-favicon';
        favicon.rel = 'icon';
        favicon.href = faviconUrl;
        document.head.appendChild(favicon);
     }
  }
  const logoUrl = safeImageUrl(activeSettings.Logo_URL);
  if (logoUrl) {
     document.querySelectorAll('.dynamic-logo-img').forEach(img => {
        img.src = logoUrl;
        img.onerror = () => {
           img.classList.add('hidden');
           document.querySelectorAll('.dynamic-logo-placeholder').forEach(element => element.classList.remove('hidden'));
        };
        img.classList.remove('hidden');
     });
     document.querySelectorAll('.dynamic-logo-placeholder').forEach(el => el.classList.add('hidden'));
  }

  const gbStatus = String(activeSettings.Guestbook_Status || 'Open').trim().toLowerCase();
  const attendanceView = document.getElementById('view-attendance');
  const splash = document.getElementById('splash-screen');
  const isSplashVisible = splash && !splash.classList.contains('hidden');

  if (typeof unlockSplashButton === 'function') {
      unlockSplashButton(activeSettings.Splash_Button_Text);
  }

  if (['close', 'closed', 'tutup', 'maintenance'].includes(gbStatus)) {
      const formCard = document.getElementById('guest-form-card');
      if (formCard) formCard.classList.add('hidden');
      
      if (attendanceView && !attendanceView.classList.contains('hidden') && !isSplashVisible) {
          skipSplash(); // Panggil pelompat agar tombol rahasia ikut muncul
      }
  } else {
      const formCard = document.getElementById('guest-form-card');
      if (formCard && !isSplashVisible) formCard.classList.remove('hidden');
      
      const secretBtn = document.getElementById('btn-book-secret');
      if (secretBtn) secretBtn.remove();
  }
}

/* ================================================================
   BROWSER INFO
   ================================================================ */
function getCleanBrowserInfo() {
  const ua = navigator.userAgent;

  let browser = "Browser Lainnya";

  if (ua.includes("Instagram")) {
    browser = "Instagram InApp Browser";
  } else if (
    ua.includes("FBAN") ||
    ua.includes("FBAV")
  ) {
    browser = "Facebook InApp Browser";
  } else if (ua.includes("TikTok")) {
    browser = "TikTok InApp Browser";
  } else if (ua.includes("Edg/")) {
    browser = "Microsoft Edge";
  } else if (
    ua.includes("Chrome") &&
    !ua.includes("Edg/")
  ) {
    browser = "Google Chrome";
  } else if (
    ua.includes("Safari") &&
    !ua.includes("Chrome")
  ) {
    browser = "Apple Safari";
  } else if (ua.includes("Firefox")) {
    browser = "Mozilla Firefox";
  }

  const os =
    ua.includes("Android")
      ? "Android"
      : ua.includes("iPhone") ||
        ua.includes("iPad")
      ? "iOS"
      : ua.includes("Windows")
      ? "Windows PC"
      : ua.includes("Mac")
      ? "Mac OS"
      : "Mobile Device";

  return `${browser} (${os})`;
}

/* ================================================================
   OTP INPUT
   ================================================================ */
document.addEventListener(
  'input',
  function(e) {
    if (
      e.target &&
      ['att-code', 'reg-otp', 'recovery-otp'].includes(e.target.id)
    ) {
      e.target.value =
        e.target.value
          .replace(/\D/g, '')
          .slice(0, 4);
    }
    if (e.target && e.target.id === 'att-email') {
      const btn = document.getElementById('btn-send-code');
      if (btn && btn.disabled) {
        btn.disabled = false;
        btn.innerText = 'Kirim OTP';
      }
    }
  }
);

/* ================================================================
   LOAD FACE DETECTION MODEL
   ================================================================ */
