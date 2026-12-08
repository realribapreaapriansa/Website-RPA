async function fetchPublicPortfolio() {
  const result = await getCachedData('Portfolio', true);
  renderPublicPortfolio(result?.data || []);
}
/* ================================================================
   SAFE HELPERS
   ================================================================ */
function safeText(
  v,
  f = ''
) {
  return (
    v == null ||
    v === ''
  )
    ? f
    : String(v);
}

/* ================================================================
   SAFE URL HELPER (PENAMPIL GAMBAR BASE64 & LINK OTOMATIS)
   ================================================================ */
function safeUrl(v) {
  if (!v) return '';
  
  let str = String(v).trim();
  
  // 1. Izinkan format gambar Base64 tampil di layar
  if (str.startsWith('data:image/')) {
      return str;
  }
  
  // 2. Jika pengguna lupa mengetik https:// pada link Drive atau Web, tambahkan otomatis
  if (!/^https?:\/\//i.test(str) && str.includes('.')) {
      str = 'https://' + str;
  }

  // 3. Validasi akhir untuk link standar
  try {
    const u = new URL(str);
    return ['http:', 'https:'].includes(u.protocol) ? u.href : '';
  } catch(e) {
    // Jika format benar-benar hancur, kembalikan kosong agar layout web tidak rusak
    return '';
  }
}

function safeImageUrl(value) {
  const url = safeUrl(value);
  if (!url) return '';

  try {
    const parsedUrl = new URL(url);
    if (!['drive.google.com', 'docs.google.com', 'drive.usercontent.google.com'].includes(parsedUrl.hostname)) return url;
    const fileId = parsedUrl.searchParams.get('id') ||
      parsedUrl.pathname.match(/\/(?:file\/d|d)\/([^/]+)/)?.[1];
    return fileId
      ? `https://drive.google.com/uc?export=view&id=${encodeURIComponent(fileId)}`
      : url;
  } catch (error) {
    return '';
  }
}

function renderEmpty(
  el,
  msg
) {

  if (el) {

    el.innerHTML =
      `<div class="empty-state col-span-full bg-white rounded-3xl border shadow-sm">
        <i class="fas fa-inbox text-3xl mb-3 text-slate-300"></i>
        <p>${escapeHtml(msg)}</p>
      </div>`;
  }
}

/* ================================================================
   PUBLIC DATA LOADER (SUDAH DIBERSIHKAN DARI BUG MACET)
   ================================================================ */
async function renderPublicContent(
  force = false,
  prioritySection = 'home'
) {

  const names = [
    'Home',
    'Portfolio',
    'Career_Timeline',
    'Gallery',
    'Blog',
    ...(currentUser ? ['Documents', 'Bookmarks'] : []),
    'Contact'
  ];

  const sectionToSheet = {
    home: 'Home',
    portfolio: 'Portfolio',
    career: 'Career_Timeline',
    career_timeline: 'Career_Timeline',
    gallery: 'Gallery',
    blog: 'Blog',
    documents: 'Documents',
    contact: 'Contact',
    chat: 'Contact'
  };

  const priority =
    sectionToSheet[
      String(
        prioritySection ||
        'home'
      ).toLowerCase()
    ] ||
    'Home';

  // 1. Tampilkan Animasi Loading di Seksi yang Sedang Aktif Saja
  const containerMap = {
      'Home': 'public-home-content',
      'Portfolio': 'public-portfolio-list',
      'Career_Timeline': 'public-career-content',
      'Gallery': 'public-gallery-content',
      'Blog': 'public-blog-content',
      'Documents': 'public-documents-content',
      'Contact': 'public-chat-content'
  };
  
  const targetContainer = document.getElementById(containerMap[priority]);
  if (targetContainer && force) {
      targetContainer.innerHTML = `
          <div class="w-full py-24 flex flex-col items-center justify-center text-slate-400 animate-pulse bg-white rounded-3xl border border-slate-100 shadow-sm">
              <i class="fas fa-circle-notch fa-spin text-5xl text-blue-600 mb-4"></i>
              <p class="font-bold text-lg tracking-wide text-slate-600">Memuat Data...</p>
          </div>
      `;
  }

  // Dokumen CV/lamaran hanya diminta dari server setelah sesi login tersedia.
  if (priority === 'Documents' && !currentUser) {
    renderPublicDocuments([]);
    return;
  }

  // 2. Tarik Data Prioritas (Menu yang Sedang Diklik)
  try {
    if (priority === 'Contact') {
      renderPublicContact([]);
    } else {
      let first = await getCachedData(priority, force);
      
      const data = first?.data || [];

      if (priority === 'Home') renderPublicHome(data);
        else if (priority === 'Portfolio') renderPublicPortfolio(data);
      else if (priority === 'Career_Timeline') renderPublicCareer(data);
      else if (priority === 'Gallery') renderPublicGallery(data);
      else if (priority === 'Blog') renderPublicBlog(data);
      else if (priority === 'Documents') renderPublicDocuments(data);
    }

  } catch(error) {
    console.warn('Gagal memuat section prioritas:', error);
    if (priority === 'Portfolio' && targetContainer) {
      targetContainer.innerHTML = `<div class="col-span-full rounded-3xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-700"><p class="font-bold">Portfolio gagal dimuat.</p><button type="button" onclick="renderPublicContent(true, 'portfolio')" class="mt-3 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-rose-700 shadow-sm"><i class="fas fa-rotate"></i> Coba Lagi</button></div>`;
    }
  }

  // 3. Tarik Data Menu Lainnya di Latar Belakang (Tanpa Mengganggu Layar Utama)
  const backgroundNames = [...names, 'Banners', 'Popups'].filter(name => name !== priority && name !== 'Contact');
  Promise.allSettled(backgroundNames.map(name => getCachedData(name)))
    .then(() => {
      updatePublicBookmarkButtons();
      renderPublicBanners();
      renderPublicPopup();

      names.forEach(name => {
        if (name === priority || name === 'Contact') return;

        const data = memoryCache[name]?.data || [];

        if (name === 'Home') renderPublicHome(data);
        else if (name === 'Portfolio') renderPublicPortfolio(data);
        else if (name === 'Career_Timeline') renderPublicCareer(data);
        else if (name === 'Gallery') renderPublicGallery(data);
        else if (name === 'Blog') renderPublicBlog(data);
        else if (name === 'Documents') renderPublicDocuments(data);
      });
    })
    .catch(error => console.error('Gagal menyinkronkan konten publik di latar belakang:', error));
}

/* ================================================================
   PUBLIC HOME (DENGAN STATISTIK KOMUNITAS BERDASARKAN TANGGAL)
   ================================================================ */
let publicStatsSnapshot = { attendance: [], accounts: [] };
let publicStatsSyncTimer = null;
let selectedPublicStatsDate = '';
let publicStatsRequestSequence = 0;

// Visitor analytics use the existing Analytics sheet. Location is resolved
// silently from the public IP providers below; no browser permission prompt
// is shown and the IP itself is never stored.
let publicPageVisitStartedAt = 0;
let publicPageVisitName = '';
let publicPageVisitSession = '';
let publicAutoLocationPromise = null;
let publicAutoLocation = null;
const PUBLIC_LOCATION_CACHE_VERSION = 2;

function getPublicAutoLocation() {
  if (publicAutoLocation) return Promise.resolve(publicAutoLocation);
  if (publicAutoLocationPromise) return publicAutoLocationPromise;
  try {
    const cached = JSON.parse(sessionStorage.getItem('public_auto_location') || 'null');
    if (cached && typeof cached === 'object' && cached._version === PUBLIC_LOCATION_CACHE_VERSION) {
      publicAutoLocation = { Country: String(cached.Country || ''), City: String(cached.City || '') };
      return Promise.resolve(publicAutoLocation);
    }
  } catch (_) {}

  const saveLocation = location => {
    publicAutoLocation = { Country: String(location?.Country || ''), City: String(location?.City || '') };
    try { sessionStorage.setItem('public_auto_location', JSON.stringify({ ...publicAutoLocation, _version: PUBLIC_LOCATION_CACHE_VERSION })); } catch (_) {}
    return publicAutoLocation;
  };
  const providers = [
    fetchJsonWithTimeout('https://ipapi.co/json/', 3500).then(result => ({
      Country: String(result?.country_name || '').trim(),
      City: String(result?.city || '').trim()
    })),
    fetchJsonWithTimeout('https://ipwho.is/?fields=success,country,city', 3500).then(result => ({
      Country: result?.success ? String(result.country || '').trim() : '',
      City: result?.success ? String(result.city || '').trim() : ''
    }))
  ];
  // IP geolocation is approximate. A city is accepted only when both providers
  // agree; this prevents a single ISP gateway result from dominating the chart.
  publicAutoLocationPromise = Promise.allSettled(providers)
    .then(results => {
      const locations = results.map(item => item.status === 'fulfilled' ? item.value : {}).filter(location => location.Country || location.City);
      const country = locations.find(location => location.Country)?.Country || '';
      const cityCandidates = locations.map(location => String(location.City || '').trim().toLowerCase()).filter(Boolean);
      const city = cityCandidates.length >= 2 && cityCandidates.every(value => value === cityCandidates[0])
        ? locations.find(location => String(location.City || '').trim())?.City || ''
        : '';
      return { Country: country, City: city };
    })
    .then(saveLocation);
  return publicAutoLocationPromise;
}

function getPublicAnalyticsSession() {
  if (publicPageVisitSession) return publicPageVisitSession;
  try {
    publicPageVisitSession = sessionStorage.getItem('public_analytics_session') || '';
    if (!publicPageVisitSession) {
      publicPageVisitSession = (crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`);
      sessionStorage.setItem('public_analytics_session', publicPageVisitSession);
    }
  } catch (_) {
    publicPageVisitSession = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
  return publicPageVisitSession;
}

function getPublicDeviceType() {
  const width = Math.max(window.innerWidth || 0, document.documentElement?.clientWidth || 0);
  if (/tablet|ipad/i.test(navigator.userAgent || '') || (width >= 600 && width < 1024)) return 'Tablet';
  if (width < 600 || /mobile|android|iphone/i.test(navigator.userAgent || '')) return 'Mobile';
  return 'Desktop';
}

function flushPublicPageVisit() {
  if (!publicPageVisitStartedAt || !publicPageVisitName) return;
  const now = Date.now();
  const durationSeconds = Math.max(0, Math.round((now - publicPageVisitStartedAt) / 1000));
  if (durationSeconds < 2) return;
  publicPageVisitStartedAt = now;
  const data = {
    Timestamp: new Date(now).toISOString(),
    Page: publicPageVisitName,
    DurationSeconds: durationSeconds,
    DeviceType: getPublicDeviceType(),
    EventType: 'page_view',
    SessionID: getPublicAnalyticsSession()
  };
  const payload = { action: 'insert', sheet: 'Analytics', user: 'Anonymous', data: { ...data, ...(publicAutoLocation || {}) } };
  if (document.visibilityState === 'hidden' && navigator.sendBeacon && window.RPA_API_URL) {
    try {
      navigator.sendBeacon(window.RPA_API_URL, new Blob([JSON.stringify(payload)], { type: 'text/plain;charset=UTF-8' }));
      return;
    } catch (_) {}
  }
  getPublicAutoLocation()
    .then(location => apiCall('POST', { ...payload, data: { ...data, ...location } }))
    .then(() => invalidateCache('Analytics'))
    .catch(error => console.warn('Statistik kunjungan belum dapat disimpan ke Analytics:', error));
}

function trackPublicPageTransition(view, section) {
  const publicView = view === 'public' || view === 'visitor';
  const visitorFacingView = publicView || view === 'attendance';
  const nextPage = publicView ? String(section || 'home').trim().toLowerCase() : view === 'attendance' ? 'attendance' : '';
  if (visitorFacingView) getPublicAutoLocation();
  if (publicPageVisitName && publicPageVisitName !== nextPage) flushPublicPageVisit();
  if (!nextPage) {
    publicPageVisitName = '';
    publicPageVisitStartedAt = 0;
    return;
  }
  if (publicPageVisitName !== nextPage || !publicPageVisitStartedAt) {
    publicPageVisitName = nextPage;
    publicPageVisitStartedAt = Date.now();
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushPublicPageVisit();
  else if (publicPageVisitName) publicPageVisitStartedAt = Date.now();
});
window.addEventListener('pagehide', flushPublicPageVisit);
setInterval(() => {
  if (publicPageVisitName && publicPageVisitStartedAt && document.visibilityState === 'visible') flushPublicPageVisit();
}, 30000);

function publicStatsDateKey(item) {
  if (!item || typeof item !== 'object') return 'undated';
  const timestamp = getWaktu(item);
  if (typeof timestamp === 'number' && Number.isFinite(timestamp)) {
    const date = new Date(timestamp > 100000000000
      ? timestamp
      : Date.UTC(1899, 11, 30) + timestamp * 86400000);
    if (!Number.isNaN(date.getTime())) {
      return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
    }
  }
  const rawValue = String(timestamp || '').trim();
  if (!rawValue || rawValue.toLowerCase() === 'tanpa tanggal') return 'undated';

  const iso = rawValue.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) return `${iso[1]}-${String(iso[2]).padStart(2, '0')}-${String(iso[3]).padStart(2, '0')}`;

  const dmy = rawValue.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmy) return `${dmy[3]}-${String(dmy[2]).padStart(2, '0')}-${String(dmy[1]).padStart(2, '0')}`;

  const date = new Date(rawValue);
  if (Number.isNaN(date.getTime())) return 'undated';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function publicStatsDateLabel(dateKey, long = false) {
  if (dateKey === 'undated') return 'Tanpa tanggal';
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return long
    ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date)
    : `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`;
}

function publicStatsCompactDateLabel(dateKey) {
  if (dateKey === 'undated') return 'Tanpa';
  const [year, month, day] = dateKey.split('-');
  return `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year.slice(-2)}`;
}

function publicStatsValue(row, keys) {
  for (const key of keys) {
    const value = row?.[key];
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim();
  }
  return '';
}

function publicStatsGender(row) {
  const raw = publicStatsValue(row, ['Gender', 'gender', 'GENDER', 'Jenis_Kelamin', 'Jenis Kelamin', 'JenisKelamin', 'Jenis Gender', 'Sex', 'sex']);
  const normalized = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s_.-]+/g, '');
  if (/^(l|lakilaki|male|pria|man|m)$/.test(normalized)) return 'male';
  if (/^(p|perempuan|female|wanita|woman|f)$/.test(normalized)) return 'female';
  return '';
}

function publicStatsAge(row) {
  const raw = publicStatsValue(row, ['Age', 'age', 'Umur', 'umur', 'Usia', 'usia']);
  const numeric = Number(raw.match(/\d+(?:[.,]\d+)?/)?.[0]?.replace(',', '.'));
  if (Number.isFinite(numeric) && numeric >= 0 && numeric < 120) return Math.floor(numeric);
  const birth = publicStatsValue(row, ['BirthDate', 'DateOfBirth', 'Tanggal_Lahir', 'Tanggal Lahir', 'BirthInfo']);
  const date = birth ? new Date(birth) : null;
  if (date && !Number.isNaN(date.getTime())) {
    const now = new Date();
    let age = now.getFullYear() - date.getFullYear();
    if (now < new Date(now.getFullYear(), date.getMonth(), date.getDate())) age--;
    return age >= 0 && age < 120 ? age : null;
  }
  return null;
}

function publicStatsLocationValue(value, kind) {
  const cleaned = String(value || '').replace(/\s+/g, ' ').trim();
  if (!cleaned || /^(unknown|n\/a|na|none|null|undefined|-|local)$/i.test(cleaned)) return '';
  if (kind === 'city') {
    return cleaned
      .replace(/^(kota|kabupaten|kab\.)\s+/i, '')
      .replace(/\s+(city|regency)$/i, '')
      .trim();
  }
  return cleaned;
}

function publicStatsLocationTrusted(row) {
  return Boolean(publicStatsValue(row, ['LocationAccuracy', 'LocationSource', 'CitySource', 'GeoLocation', 'Latitude', 'Lat', 'Longitude', 'Lon']));
}

function publicStatsPageLabel(value) {
  const normalized = String(value || '').replace(/^https?:\/\/[^/]+/i, '').replace(/^\/+/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!normalized) return 'Home';
  return normalized.split(' ').map(word => word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : '').join(' ');
}

function publicAnalyticsDate(row) {
  const raw = publicStatsValue(row, ['Timestamp', 'Waktu', 'CreatedAt', 'Date', 'Tanggal', 'VisitTime', 'Time']);
  if (!raw) return null;
  const numeric = Number(raw);
  if (Number.isFinite(numeric)) {
    if (numeric > 100000000000) return new Date(numeric);
    if (numeric > 1000000000) return new Date(numeric * 1000);
    if (numeric > 20000 && numeric < 100000) return new Date(Date.UTC(1899, 11, 30) + numeric * 86400000);
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function publicAnalyticsDuration(row) {
  const value = Number(publicStatsValue(row, ['DurationSeconds', 'ActiveSeconds', 'Duration', 'Durasi', 'Seconds']));
  if (!Number.isFinite(value) || value < 0) return 0;
  return value > 86400 ? Math.round(value / 1000) : Math.round(value);
}

function publicStatsDonut(data) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  if (!total) return '<div class="public-stats-no-data">Belum ada data jenis kelamin.</div>';
  let offset = 0;
  const colors = ['#2563eb', '#ec4899', '#94a3b8'];
  const gradient = data.map((item, index) => {
    const start = offset;
    offset += item.value / total * 100;
    return `${colors[index]} ${start}% ${offset}%`;
  }).join(', ');
  return `<div class="public-stats-donut-wrap"><div class="public-stats-donut" style="background:conic-gradient(${gradient})"><span><strong>${total}</strong><small>profil</small></span></div><div class="public-stats-chart-legend">${data.map((item, index) => `<span><i style="--legend-color:${colors[index]}"></i>${escapeHtml(item.label)} <b>${item.value}</b></span>`).join('')}</div></div>`;
}

function buildPublicAdvancedStats(attendance, accounts, analytics) {
  const pageEvents = analytics.filter(row => {
    const type = publicStatsValue(row, ['EventType', 'Event', 'Type']).toLowerCase();
    return !type || type === 'page_view';
  });
  const profiles = [...attendance, ...accounts];
  const locationSessions = new Map();
  pageEvents.forEach((row, index) => {
    const country = publicStatsValue(row, ['Negara', 'Country', 'country', 'Negara_Asal']);
    const city = publicStatsValue(row, ['Kota', 'City', 'city', 'Kabupaten', 'Kota_Kabupaten']);
    if (!country && !city) return;
    const sessionId = publicStatsValue(row, ['SessionID', 'SessionId', 'sessionId']);
    locationSessions.set(sessionId || `location-${index}`, row);
  });
  // Guestbook coordinates/reverse-geocoding are more precise than IP-only
  // Analytics, so use them as the authoritative location source when present.
  const profileLocationRecords = profiles.filter(row =>
    publicStatsLocationValue(publicStatsValue(row, ['Negara', 'Country', 'country', 'Negara_Asal']), 'country') ||
    publicStatsLocationValue(publicStatsValue(row, ['Kota', 'City', 'city', 'Kabupaten', 'Kota_Kabupaten']), 'city')
  );
  const locationRecords = profileLocationRecords.length ? profileLocationRecords : [...locationSessions.values()];
  const gender = { male: 0, female: 0 };
  const ages = [
    { label: '2-5', min: 2, max: 5, male: 0, female: 0, total: 0 },
    { label: '6-9', min: 6, max: 9, male: 0, female: 0, total: 0 },
    { label: '10-12', min: 10, max: 12, male: 0, female: 0, total: 0 },
    { label: '13-15', min: 13, max: 15, male: 0, female: 0, total: 0 },
    { label: '16-18', min: 16, max: 18, male: 0, female: 0, total: 0 },
    { label: '19-25', min: 19, max: 25, male: 0, female: 0, total: 0 },
    { label: '26-45', min: 26, max: 45, male: 0, female: 0, total: 0 },
    { label: '46-60', min: 46, max: 60, male: 0, female: 0, total: 0 },
    { label: '61-70', min: 61, max: 70, male: 0, female: 0, total: 0 },
    { label: '71-80', min: 71, max: 80, male: 0, female: 0, total: 0 },
    { label: '81+', min: 81, max: Infinity, male: 0, female: 0, total: 0 }
  ];
  const countries = new Map();
  const cities = new Map();
  profiles.forEach(row => {
    const sexKey = publicStatsGender(row);
    const age = publicStatsAge(row);
    const validAge = Number.isFinite(age) && age >= 2 && age < 120;
    // Only count records whose gender is explicitly Laki-laki/Perempuan. This
    // keeps the donut and pyramid honest and prevents an artificial grey
    // “Belum diisi” category from swallowing valid demographic data.
    if (!sexKey) return;
    gender[sexKey]++;
    if (validAge) {
      const bucket = ages.find(item => age >= item.min && age <= item.max);
      if (bucket) {
        bucket.total++;
        bucket[sexKey]++;
      }
    }
  });
  locationRecords.forEach(row => {
    const country = publicStatsLocationValue(publicStatsValue(row, ['Negara', 'Country', 'country', 'Negara_Asal']), 'country');
    const city = publicStatsLocationValue(publicStatsValue(row, ['Kota', 'City', 'city', 'Kabupaten', 'Kota_Kabupaten']), 'city');
    if (country) countries.set(country, (countries.get(country) || 0) + 1);
    if (city) cities.set(city, (cities.get(city) || 0) + 1);
  });

  const genderCard = `<section class="public-stats-card"><div class="public-stats-card-heading"><div><p>DEMOGRAFI</p><h3>Jenis Kelamin</h3></div><i class="fas fa-venus-mars"></i></div>${publicStatsDonut([{ label: 'Laki-laki', value: gender.male }, { label: 'Perempuan', value: gender.female }])}<small class="public-stats-source-note">Berdasarkan data gender yang tersimpan di Buku Tamu.</small></section>`;

  const maxAge = Math.max(1, ...ages.map(item => item.total));
  const ageRows = ages.map(item => {
    return `<div class="public-stats-pyramid-row"><div class="public-stats-pyramid-side"><b>${item.male}</b><i style="width:${item.male / maxAge * 100}%;background:#3b82f6"></i></div><span>${item.label}</span><div class="public-stats-pyramid-side is-female"><i style="width:${item.female / maxAge * 100}%;background:#ec4899"></i><b>${item.female}</b></div></div>`;
  }).join('');
  const ageCard = `<section class="public-stats-card"><div class="public-stats-card-heading"><div><p>DEMOGRAFI</p><h3>Piramida Umur</h3></div><i class="fas fa-people-group"></i></div><div class="public-stats-pyramid-legend"><span><i></i>Laki-laki</span><span><i></i>Perempuan</span></div><div class="public-stats-pyramid">${ageRows}</div><small class="public-stats-source-note">Jumlah profil per kelompok umur.</small></section>`;

  const renderLocationList = (map, title, icon, color) => {
    const items = [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const max = Math.max(1, ...items.map(item => item[1]));
    return `<div class="public-stats-location-group"><h4><i class="fas ${icon}"></i>${title}</h4>${items.length ? items.map(([name, count]) => `<div class="public-stats-location-row"><div><span>${escapeHtml(name)}</span><b>${count}</b></div><i style="--bar-width:${count / max * 100}%;--bar-color:${color}"></i></div>`).join('') : '<p class="public-stats-no-data">Belum ada data.</p>'}</div>`;
  };
  const locationCard = `<section class="public-stats-card"><div class="public-stats-card-heading"><div><p>DEMOGRAFI</p><h3>Lokasi Pengunjung</h3></div><i class="fas fa-location-dot"></i></div><div class="public-stats-location-grid">${renderLocationList(countries, 'Negara', 'fa-earth-asia', '#0ea5e9')}${renderLocationList(cities, 'Kota/Kabupaten', 'fa-city', '#8b5cf6')}</div><small class="public-stats-source-note">Lokasi kota/kabupaten dikonsolidasikan dari dua penyedia IP dan ditampilkan sebagai perkiraan jaringan.</small></section>`;

  const pageTotals = new Map();
  pageEvents.forEach(row => {
    const page = publicStatsValue(row, ['Page', 'PageName', 'Section', 'Halaman', 'Path', 'URL']);
    if (!page) return;
    const item = pageTotals.get(page) || { visits: 0, duration: 0, buckets: [0, 0, 0, 0], dates: new Set() };
    const duration = publicAnalyticsDuration(row);
    item.visits++;
    item.duration += duration;
    item.buckets[duration < 10 ? 0 : duration < 30 ? 1 : duration < 60 ? 2 : 3]++;
    const dateKey = publicStatsDateKey(row);
    if (dateKey !== 'undated') item.dates.add(dateKey);
    pageTotals.set(page, item);
  });
  const pageRows = [...pageTotals.entries()].sort((a, b) => b[1].visits - a[1].visits).slice(0, 6);
  const pageMax = Math.max(1, ...pageRows.map(([, value]) => value.visits));
  const pageColors = ['#93c5fd', '#60a5fa', '#3b82f6', '#1d4ed8'];
  const pageCard = `<section class="public-stats-card"><div class="public-stats-card-heading"><div><p>PERILAKU</p><h3>Halaman &amp; Durasi Aktif</h3></div><i class="fas fa-layer-group"></i></div><div class="public-stats-stack-legend"><span><i></i>&lt;10 dtk</span><span><i></i>10-29 dtk</span><span><i></i>30-59 dtk</span><span><i></i>&gt;=60 dtk</span></div>${pageRows.length ? `<div class="public-stats-page-chart">${pageRows.map(([page, value]) => { const pageLabel = publicStatsPageLabel(page); return `<div class="public-stats-page-bar"><div class="public-stats-page-stack" style="height:${value.visits / pageMax * 100}%" title="${escapeHtml(pageLabel)}: ${value.visits} kunjungan; aktif ${Math.floor(value.duration / 60)}m ${value.duration % 60}d">${value.buckets.map((count, i) => `<i style="flex:${count};background:${pageColors[i]}" title="${count} kunjungan aktif"></i>`).join('')}</div><b>${value.visits}</b><span title="${escapeHtml(pageLabel)}">${escapeHtml(pageLabel)}</span><small>${Math.floor(value.duration / 60)}m ${value.duration % 60}d</small><small>${[...value.dates].sort().map(publicStatsCompactDateLabel).join(', ') || 'Tanpa tanggal'}</small></div>`; }).join('')}</div>` : '<p class="public-stats-no-data">Belum ada aktivitas halaman. Data tercatat setelah pengunjung berpindah halaman atau meninggalkan website.</p>'}<small class="public-stats-source-note">Tanggal di bawah setiap batang adalah tanggal aktivitas yang direkam.</small></section>`;

  const hourly = Array(24).fill(0);
  pageEvents.forEach(row => { const date = publicAnalyticsDate(row); if (date) hourly[date.getHours()]++; });
  const lineW = 420, lineH = 150, lineLeft = 28, lineTop = 12, lineBottom = 118;
  const lineMax = Math.max(1, ...hourly);
  const linePoints = hourly.map((value, i) => `${lineLeft + i * (lineW - lineLeft - 8) / 23},${lineBottom - value / lineMax * (lineBottom - lineTop)}`).join(' ');
  const lineGrid = [0, .5, 1].map(f => `<line x1="${lineLeft}" y1="${lineTop + f * (lineBottom - lineTop)}" x2="${lineW - 8}" y2="${lineTop + f * (lineBottom - lineTop)}" class="public-chart-gridline"/>`).join('');
  const lineDateKeys = [...new Set(pageEvents.map(publicStatsDateKey).filter(key => key !== 'undated'))].sort();
  const lineDateLabel = lineDateKeys.length ? `${publicStatsDateLabel(lineDateKeys[0])} - ${publicStatsDateLabel(lineDateKeys[lineDateKeys.length - 1])}` : 'Tanpa tanggal';
  const lineCard = `<section class="public-stats-card"><div class="public-stats-card-heading"><div><p>AKTIVITAS</p><h3>Waktu Aktif</h3></div><i class="fas fa-clock"></i></div>${pageEvents.some(publicAnalyticsDate) ? `<div class="public-stats-svg-scroll"><svg viewBox="0 0 ${lineW} ${lineH}" role="img" aria-label="Jumlah aktivitas menurut jam"><title>Aktivitas pengunjung per jam</title>${lineGrid}<polyline points="${linePoints}" fill="none" stroke="#2563eb" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${hourly.map((value, i) => { const x = lineLeft + i * (lineW - lineLeft - 8) / 23; const y = lineBottom - value / lineMax * (lineBottom - lineTop); return `<circle cx="${x}" cy="${y}" r="3" fill="#2563eb"><title>${String(i).padStart(2, '0')}:00 - ${value} kunjungan</title></circle>`; }).join('')}${[0, 6, 12, 18, 23].map(hour => `<text x="${lineLeft + hour * (lineW - lineLeft - 8) / 23}" y="139" text-anchor="middle" class="public-chart-y-label">${String(hour).padStart(2, '0')}:00</text>`).join('')}</svg></div>` : '<p class="public-stats-no-data">Belum ada data waktu kunjungan.</p>'}<small class="public-stats-source-note">Tanggal data: ${lineDateLabel}. Jam mengikuti waktu perangkat pengunjung.</small></section>`;

  const deviceNames = ['Desktop', 'Mobile', 'Tablet'];
  const deviceColors = ['#3b82f6', '#10b981', '#f59e0b'];
  const deviceTotals = [0, 0, 0];
  const deviceSessions = new Map();
  pageEvents.forEach((row, rowIndex) => {
    const device = publicStatsValue(row, ['DeviceType', 'Device', 'Perangkat', 'Device_Type', 'Jenis_Perangkat']).toLowerCase();
    const index = /tablet|ipad/.test(device) ? 2 : /mobile|phone|hp|android|iphone/.test(device) ? 1 : /desktop|laptop|pc|windows|mac|linux/.test(device) ? 0 : -1;
    if (index < 0) return;
    // Analytics can contain several page_view/duration rows for one visit.
    // Count one unique session per device instead of counting every event (or
    // every Buku Tamu/akun record) repeatedly.
    const sessionKey = publicStatsValue(row, ['SessionID', 'SessionId', 'sessionId']) || `analytics-${rowIndex}`;
    if (!deviceSessions.has(sessionKey)) deviceSessions.set(sessionKey, index);
  });
  deviceSessions.forEach(index => { deviceTotals[index]++; });
  const radarW = 360, radarH = 260, radarCx = 180, radarCy = 126, radarRadius = 84;
  const radarAngles = deviceNames.map((_, index) => -Math.PI / 2 + index * (Math.PI * 2 / 3));
  const radarPoint = (radius, index) => `${radarCx + Math.cos(radarAngles[index]) * radius},${radarCy + Math.sin(radarAngles[index]) * radius}`;
  const radarMax = Math.max(1, ...deviceTotals);
  const radarGrid = [0.25, 0.5, 0.75, 1].map(level => `<polygon points="${deviceNames.map((_, index) => radarPoint(radarRadius * level, index)).join(' ')}" class="public-radar-grid"/>`).join('');
  const radarAxes = deviceNames.map((name, index) => `<line x1="${radarCx}" y1="${radarCy}" x2="${radarPoint(radarRadius, index).split(',')[0]}" y2="${radarPoint(radarRadius, index).split(',')[1]}" class="public-radar-axis"/><text x="${radarCx + Math.cos(radarAngles[index]) * (radarRadius + 24)}" y="${radarCy + Math.sin(radarAngles[index]) * (radarRadius + 24)}" text-anchor="middle" class="public-radar-label">${name}</text>`).join('');
  const radarData = deviceNames.map((_, index) => radarPoint(radarRadius * deviceTotals[index] / radarMax, index)).join(' ');
  const deviceDateKeys = [...new Set(pageEvents.map(publicStatsDateKey).filter(key => key !== 'undated'))].sort();
  const deviceDateLabel = deviceDateKeys.length ? `${publicStatsDateLabel(deviceDateKeys[0])} - ${publicStatsDateLabel(deviceDateKeys[deviceDateKeys.length - 1])}` : 'Tanpa tanggal';
  const areaCard = `<section class="public-stats-card"><div class="public-stats-card-heading"><div><p>PERANGKAT</p><h3>Radar Perangkat</h3></div><i class="fas fa-microchip"></i></div><div class="public-stats-chart-legend">${deviceNames.map((name, i) => `<span><i style="--legend-color:${deviceColors[i]}"></i>${name} <b>${deviceTotals[i]}</b></span>`).join('')}</div>${deviceSessions.size ? `<div class="public-stats-svg-scroll"><svg class="public-radar-chart" viewBox="0 0 ${radarW} ${radarH}" role="img" aria-label="Radar sesi unik berdasarkan perangkat"><title>Radar perangkat</title>${radarGrid}${radarAxes}<polygon points="${radarData}" class="public-radar-data" fill="${deviceColors[0]}" fill-opacity=".28" stroke="${deviceColors[0]}" stroke-width="3"/>${deviceNames.map((_, index) => { const point = radarPoint(radarRadius * deviceTotals[index] / radarMax, index).split(','); return `<circle cx="${point[0]}" cy="${point[1]}" r="4" fill="${deviceColors[index]}"><title>${deviceNames[index]}: ${deviceTotals[index]} sesi unik</title></circle>`; }).join('')}</svg></div>` : '<p class="public-stats-no-data">Belum ada sesi perangkat.</p>'}<small class="public-stats-source-note">Tanggal data: ${deviceDateLabel}. Setiap SessionID dihitung satu kali.</small></section>`;
  return `<div class="public-stats-card-grid">${genderCard}${ageCard}${locationCard}${pageCard}${lineCard}${areaCard}</div>`;
}

function buildPublicStatsDashboard(attendance, accounts) {
  const grouped = new Map();
  const addRows = (rows, series) => (Array.isArray(rows) ? rows : []).forEach(row => {
    if (!row || typeof row !== 'object') return;
    const dateKey = publicStatsDateKey(row);
    if (!grouped.has(dateKey)) grouped.set(dateKey, { attendance: [], accounts: [] });
    grouped.get(dateKey)[series].push(row);
  });
  addRows(attendance, 'attendance');
  addRows(accounts, 'accounts');

  const dates = [...grouped.keys()].sort((a, b) => {
    if (a === 'undated') return 1;
    if (b === 'undated') return -1;
    return a.localeCompare(b);
  });
  if (!dates.length) return `<section class="public-stats-panel"><div class="public-stats-title-box"><div class="public-stats-heading"><div><h2 class="text-xl font-black text-slate-900 mt-1">Statistik Pengunjung</h2></div><i class="fas fa-chart-pie text-blue-500 text-2xl" aria-hidden="true"></i></div></div><div class="public-stats-bar-box"><p class="text-sm text-slate-500 mb-4">Belum ada data buku tamu atau registrasi akun.</p></div>${buildPublicAdvancedStats(attendance, accounts, publicStatsSnapshot.analytics || [])}</section>`;

  const maximum = Math.max(1, ...dates.map(date => Math.max(grouped.get(date).attendance.length, grouped.get(date).accounts.length)));
  const tickStep = Math.max(1, Math.ceil(maximum / 5));
  const scaleMaximum = tickStep * 5;
  const left = 48;
  const top = 18;
  const plotHeight = 160;
  const bottom = top + plotHeight;
  // Setiap tanggal memakai lebar grup yang sama agar jarak antarkelompok simetris.
  // Lebar ini dibuat rapat dengan dua batang dan label tanggal di bawahnya.
  const groupWidth = 36;
  const width = left + dates.length * groupWidth + 12;
  const height = 224;
  const dateLabelWidth = 14;
  const dateLabelHeight = 38;
  const dateLabelY = bottom + 1;
  const ticks = Array.from({ length: 6 }, (_, index) => index * tickStep);

  const grid = ticks.map(value => {
    const y = bottom - (value / scaleMaximum) * plotHeight;
    return `<line x1="${left}" y1="${y}" x2="${width - 12}" y2="${y}" class="public-chart-gridline"/><text x="${left - 10}" y="${y + 4}" class="public-chart-y-label" text-anchor="end">${value}</text>`;
  }).join('');

  const bars = dates.map((dateKey, index) => {
    const values = grouped.get(dateKey);
    const center = left + index * groupWidth + groupWidth / 2;
    const barWidth = 13;
    const gap = 4;
    const pairWidth = barWidth * 2 + gap;
    const attendanceX = center - pairWidth / 2;
    const accountsX = attendanceX + barWidth + gap;
    const attendanceHeight = (values.attendance.length / scaleMaximum) * plotHeight;
    const accountHeight = (values.accounts.length / scaleMaximum) * plotHeight;
    const attendanceY = bottom - attendanceHeight;
    const accountY = bottom - accountHeight;
    const dateAttr = escapeHtml(dateKey);
    const label = publicStatsDateLabel(dateKey);
    const dateLabelCenterY = dateLabelY + dateLabelHeight / 2;
    const keydown = "if(event.key==='Enter'||event.key===' '){event.preventDefault();showPublicStatsDetails(this.dataset.date)}";
    return `<g class="public-chart-date-group" data-date="${dateAttr}" tabindex="0" role="button" aria-pressed="false" aria-label="Statistik ${escapeHtml(label)}. Buku Tamu: ${values.attendance.length}; Akun Terdaftar: ${values.accounts.length}" onclick="showPublicStatsDetails(this.dataset.date)" onkeydown="${keydown}">
      <rect class="public-chart-date-hit-area" x="${center - groupWidth / 2}" y="${top}" width="${groupWidth}" height="${plotHeight}" aria-hidden="true"/>
      <rect class="public-chart-bar public-chart-bar-attendance" x="${attendanceX}" y="${attendanceY}" width="${barWidth}" height="${Math.max(0, attendanceHeight)}" rx="4"><title>Buku Tamu · ${escapeHtml(label)} · ${values.attendance.length}</title></rect>
      <rect class="public-chart-bar public-chart-bar-accounts" x="${accountsX}" y="${accountY}" width="${barWidth}" height="${Math.max(0, accountHeight)}" rx="4"><title>Akun Terdaftar · ${escapeHtml(label)} · ${values.accounts.length}</title></rect>
      <rect class="public-chart-date-label-box" x="${center - dateLabelWidth / 2}" y="${dateLabelY}" width="${dateLabelWidth}" height="${dateLabelHeight}" rx="4" aria-hidden="true"/>
      <text x="${center}" y="${dateLabelCenterY}" transform="rotate(-90 ${center} ${dateLabelCenterY})" class="public-chart-x-label" text-anchor="middle" aria-hidden="true">${escapeHtml(publicStatsCompactDateLabel(dateKey))}</text>
    </g>`;
  }).join('');

  return `<section class="public-stats-panel mb-6" aria-labelledby="public-stats-heading">
    <div class="public-stats-title-box"><div class="public-stats-heading"><div><h2 id="public-stats-heading" class="text-xl font-black text-slate-900 mt-1">Statistik Pengunjung</h2></div><i class="fas fa-chart-column text-blue-500 text-2xl" aria-hidden="true"></i></div></div>
    <div class="public-stats-bar-box"><h3 class="public-stats-bar-title">Data Buku Tamu &amp; Registrasi Akun</h3>
    <div class="public-chart-legend"><span><i class="fas fa-book public-chart-legend-icon public-chart-bar-attendance" aria-hidden="true"></i>Buku Tamu</span><span><i class="fas fa-pen public-chart-legend-icon public-chart-bar-accounts" aria-hidden="true"></i>Registrasi Akun</span></div>
    <div class="public-chart-scroll"><svg class="public-stats-chart" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Grafik batang jumlah Buku Tamu dan Akun Terdaftar per tanggal">
      ${grid}<line x1="${left}" y1="${top}" x2="${left}" y2="${bottom}" class="public-chart-axis"/><line x1="${left}" y1="${bottom}" x2="${width - 8}" y2="${bottom}" class="public-chart-axis"/>
      <text x="13" y="${top + plotHeight / 2}" class="public-chart-axis-title" text-anchor="middle" transform="rotate(-90 13 ${top + plotHeight / 2})">Jumlah Data</text>
      ${bars}
    </svg></div>
    <div class="public-stats-date-caption">Tanggal</div>
    <div class="public-stats-summary" aria-label="Ringkasan seluruh data"><div><i class="fas fa-book" aria-hidden="true"></i><span>Buku Tamu<strong>${attendance.length}</strong></span></div><div><i class="fas fa-pen" aria-hidden="true"></i><span>Registrasi Akun<strong>${accounts.length}</strong></span></div></div>
    <div id="public-stats-details" class="public-stats-details" aria-live="polite"><p class="text-sm text-slate-500">Pilih salah satu batang untuk membuka Riwayat Tamu dan Registrasi Akun pada tanggal tersebut.</p></div></div>
    ${buildPublicAdvancedStats(attendance, accounts, publicStatsSnapshot.analytics || [])}
  </section>`;
}

function renderPublicStatsItems(rows, kind) {
  if (!rows.length) return `<p class="public-stats-empty">Tidak ada data ${kind === 'attendance' ? 'Buku Tamu' : 'Registrasi Akun'} pada tanggal ini.</p>`;
  return rows.map(item => {
    const name = safeText(item.Nama || item.FullName || item.Username, 'Anonim');
    const age = item.Umur || item.Age ? `${item.Umur || item.Age} thn` : '';
    const gender = item.Gender || item.Jenis_Kelamin || '';
    const location = item.Negara || item.Country || item.country || item.Location || '';
    const city = item.Kota || item.City || item.city || '';
    const detail = kind === 'attendance'
      ? (age || 'Pengunjung')
      : ([age, gender, [city, location].filter(Boolean).join(', ')].filter(Boolean).join(' · ') || 'Pengguna Baru');
    const time = String(getWaktu(item) || '').match(/\b\d{1,2}:\d{2}(?::\d{2})?\b/)?.[0] || '';
    return `<article class="public-stats-record"><div><p class="font-bold text-slate-800">${escapeHtml(name)}</p><p class="text-xs text-slate-500 mt-1">${escapeHtml(detail)}</p></div>${time ? `<time class="text-xs text-slate-400">${escapeHtml(time)}</time>` : ''}</article>`;
  }).join('');
}

function showPublicStatsDetails(dateKey) {
  const panel = document.getElementById('public-stats-details');
  if (!panel) return;
  const attendance = publicStatsSnapshot.attendance.filter(item => publicStatsDateKey(item) === dateKey);
  const accounts = publicStatsSnapshot.accounts.filter(item => publicStatsDateKey(item) === dateKey);
  if (!attendance.length && !accounts.length) return;

  selectedPublicStatsDate = dateKey;
  panel.dataset.date = dateKey;
  panel.closest('.public-stats-panel')
    ?.querySelectorAll('.public-chart-date-group')
    .forEach(group => group.setAttribute('aria-pressed', String(group.dataset.date === dateKey)));
  const dateLabel = publicStatsDateLabel(dateKey, true);
  panel.innerHTML = `<div class="public-stats-detail-heading"><div><h3 class="font-black text-slate-900">Detail ${escapeHtml(dateLabel)}</h3><p class="text-xs text-slate-500 mt-1">${attendance.length} tamu · ${accounts.length} registrasi akun</p></div><button type="button" class="public-stats-close" aria-label="Tutup detail" onclick="resetPublicStatsDetails()"><i class="fas fa-xmark"></i></button></div>
    <div class="public-stats-detail-grid"><section><h4><i class="fas fa-book text-emerald-600"></i> Data Buku Tamu</h4>${renderPublicStatsItems(attendance, 'attendance')}</section><section><h4><i class="fas fa-pen text-blue-600"></i> Registrasi Akun</h4>${renderPublicStatsItems(accounts, 'accounts')}</section></div>`;
}

function resetPublicStatsDetails() {
  const panel = document.getElementById('public-stats-details');
  if (panel) {
    selectedPublicStatsDate = '';
    delete panel.dataset.date;
    panel.closest('.public-stats-panel')
      ?.querySelectorAll('.public-chart-date-group')
      .forEach(group => group.setAttribute('aria-pressed', 'false'));
    panel.innerHTML = '<p class="text-sm text-slate-500">Pilih salah satu batang untuk membuka Riwayat Tamu dan Registrasi Akun pada tanggal tersebut.</p>';
  }
}

async function refreshPublicHomeStats(forceRefresh = false) {
  const requestSequence = ++publicStatsRequestSequence;
  const [attResult, usersResult, analyticsResult] = await Promise.allSettled([
    getCachedData('Visitor_Attendance', forceRefresh),
    getCachedData('Users', forceRefresh),
    getCachedData('Analytics', forceRefresh)
  ]);
  if (requestSequence !== publicStatsRequestSequence) return;
  if (attResult.status === 'rejected' && usersResult.status === 'rejected' && analyticsResult.status === 'rejected') {
    throw new Error('Data buku tamu dan akun Visitor tidak dapat dimuat.');
  }

  const attendance = attResult.status === 'fulfilled'
    ? [...(Array.isArray(attResult.value.data) ? attResult.value.data : [])].filter(Boolean).reverse()
    : [];
  const accounts = usersResult.status === 'fulfilled'
    ? [...(Array.isArray(usersResult.value.data) ? usersResult.value.data : [])]
      .filter(isVisitorAccountRecord)
      .reverse()
    : [];
  const analytics = analyticsResult.status === 'fulfilled'
    ? [...(Array.isArray(analyticsResult.value.data) ? analyticsResult.value.data : [])].filter(Boolean)
    : [];
  publicStatsSnapshot = { attendance, accounts, analytics };

  const statsContainer = document.getElementById('public-stats-container');
  if (!statsContainer) return;
  const failedSources = [
    attResult.status === 'rejected' ? 'Buku Tamu' : '',
    usersResult.status === 'rejected' ? 'Akun Visitor' : '',
    analyticsResult.status === 'rejected' ? 'Analytics' : ''
  ].filter(Boolean);
  const warning = failedSources.length
    ? `<p class="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">Sebagian statistik tidak dapat dimuat: ${escapeHtml(failedSources.join(', '))}.</p>`
    : '';
  statsContainer.innerHTML = warning + buildPublicStatsDashboard(attendance, accounts);
  const selectedDateStillExists = selectedPublicStatsDate &&
    [...attendance, ...accounts].some(item => publicStatsDateKey(item) === selectedPublicStatsDate);
  if (selectedDateStillExists) {
    showPublicStatsDetails(selectedPublicStatsDate);
  } else {
    selectedPublicStatsDate = '';
  }
}

function schedulePublicHomeStatsSync() {
  if (publicStatsSyncTimer) clearInterval(publicStatsSyncTimer);
  if (currentPublicSection !== 'home') {
    publicStatsSyncTimer = null;
    return;
  }
  publicStatsSyncTimer = setInterval(() => {
    if (currentPublicSection !== 'home') {
      clearInterval(publicStatsSyncTimer);
      publicStatsSyncTimer = null;
      return;
    }
    if (document.visibilityState !== 'visible') return;
    refreshPublicHomeStats(true).catch(error => console.error('Gagal menyinkronkan statistik publik:', error));
  }, 60000);
}

async function renderPublicHome(r) {
  if (publicStatsSyncTimer) {
    clearInterval(publicStatsSyncTimer);
    publicStatsSyncTimer = null;
  }
  const e = document.getElementById('public-home-content');
  if (!e) return;

  const x = r.find(isRecordPublished) || r[0];
  if (!x) {
    e.className = 'w-full';
    renderEmpty(e, 'Belum ada konten Home.');
    return;
  }

  const img = safeImageUrl(x.Avatar_URL || x.HeroImage_URL || x.Hero_Image_URL || x.Hero_URL || x.Image_URL || x.ImageURL || x.CoverImage_URL);
  const profileName = safeText(x.FullName, safeText(x.Title, 'Portfolio'));
  const profileTitle = safeText(x.Title, '');
  const profileSubtitle = safeText(x.Subtitle, '');
  const profileDescription = safeText(x.Hero_Description || x.Description, '');
  const htmlHero = `<div class="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-8 md:p-14 shadow-sm border border-slate-200 flex flex-col md:flex-row items-center gap-5 sm:gap-8 md:gap-10">${img ? `<img src="${escapeHtml(img)}" onerror="this.style.display='none'" class="w-28 h-28 sm:w-36 sm:h-36 md:w-52 md:h-52 rounded-full object-cover shadow-xl border-4 border-white shrink-0" alt="Foto profil ${escapeHtml(profileName)}">` : ''}<div class="text-center md:text-left flex-1 min-w-0 w-full"><p class="text-xs font-black uppercase tracking-[0.18em] text-blue-600 mb-2">Profil</p><h1 class="text-2xl sm:text-3xl md:text-5xl font-black text-slate-900 leading-tight break-words">${escapeHtml(profileName)}</h1>${profileTitle ? `<p class="text-blue-600 font-bold mt-2 sm:mt-3">${escapeHtml(profileTitle)}</p>` : ''}${profileSubtitle ? `<p class="text-slate-500 mt-2 text-sm md:text-base font-semibold">${escapeHtml(profileSubtitle)}</p>` : ''}${profileDescription ? `<p class="text-slate-500 mt-3 sm:mt-4 max-w-2xl text-sm md:text-base leading-relaxed whitespace-pre-line">${escapeHtml(profileDescription)}</p>` : ''}</div></div>`;
  const visitorWelcome = currentUser
    ? `<div class="bg-slate-900 rounded-3xl p-5 sm:p-6 text-white shadow-lg flex items-center gap-4"><span class="w-12 h-12 rounded-2xl bg-white/10 text-blue-300 flex items-center justify-center text-xl shrink-0"><i class="fas fa-user"></i></span><div class="min-w-0"><p class="text-xs uppercase tracking-wider text-slate-400 font-bold">Dashboard Visitor</p><h2 class="font-black text-lg truncate">Halo, ${escapeHtml(safeText(currentUser.FullName, 'Visitor'))}</h2><p class="text-sm text-slate-400 truncate">${escapeHtml(safeText(currentUser.Email))}</p></div></div>`
    : '';
  const quickAccess = `<nav class="public-home-quick-access" aria-label="Akses cepat">
    <button type="button" class="public-home-quick-access-btn" onclick="switchPublicSection('portfolio')" aria-label="Portfolio dan Career" title="Portfolio &amp; Career"><i class="fas fa-briefcase" aria-hidden="true"></i><span class="sr-only">Portfolio &amp; Career</span></button>
    <button type="button" class="public-home-quick-access-btn" onclick="switchPublicSection('documents')" aria-label="CV dan Lamaran Kerja" title="CV &amp; Lamaran Kerja"><i class="fas fa-file-lines" aria-hidden="true"></i><span class="sr-only">CV &amp; Lamaran Kerja</span></button>
    <button type="button" class="public-home-quick-access-btn" onclick="switchPublicSection('gallery')" aria-label="Gallery" title="Gallery"><i class="fas fa-images" aria-hidden="true"></i><span class="sr-only">Gallery</span></button>
    <button type="button" class="public-home-quick-access-btn" onclick="switchPublicSection('blog')" aria-label="Blog" title="Blog"><i class="fas fa-newspaper" aria-hidden="true"></i><span class="sr-only">Blog</span></button>
    <button type="button" class="public-home-quick-access-btn" onclick="switchPublicSection('profile')" aria-label="Profil" title="Profil"><i class="fas fa-user" aria-hidden="true"></i><span class="sr-only">Profil</span></button>
    <button type="button" class="public-home-quick-access-btn" onclick="switchPublicSection('chat')" aria-label="Chat" title="Chat"><i class="fas fa-comments" aria-hidden="true"></i><span class="sr-only">Chat</span></button>
  </nav>`;
  
  e.className = 'flex flex-col gap-6 animate-fade-in w-full';
  const hasCachedStats = publicStatsSnapshot.attendance.length || publicStatsSnapshot.accounts.length || publicStatsSnapshot.analytics?.length;
  const initialStats = hasCachedStats
    ? buildPublicStatsDashboard(publicStatsSnapshot.attendance, publicStatsSnapshot.accounts)
    : '<div class="text-center text-slate-500 text-sm py-12 bg-white rounded-3xl border shadow-sm"><i class="fas fa-spinner fa-spin text-3xl mb-3 text-blue-500"></i><br>Menarik Data Komunitas...</div>';
  e.innerHTML = visitorWelcome + htmlHero + quickAccess + `<div id="public-stats-container" class="mt-6 w-full">${initialStats}</div>`;

  if (currentPublicSection !== 'home') return;

  refreshPublicHomeStats().catch(err => {
    console.error('Gagal memuat statistik pengunjung:', err);
    const statsContainer = document.getElementById('public-stats-container');
    if (statsContainer && (publicStatsSnapshot.attendance.length || publicStatsSnapshot.accounts.length || publicStatsSnapshot.analytics?.length)) {
      statsContainer.insertAdjacentHTML('afterbegin', '<p class="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">Sinkronisasi gagal. Menampilkan statistik terakhir yang tersedia.</p>');
    } else if (statsContainer) {
      statsContainer.innerHTML = '<div class="p-4 text-center text-rose-500 text-sm bg-rose-50 rounded-2xl">Gagal memuat data statistik.</div>';
    }
  });
  schedulePublicHomeStatsSync();
}

function renderPublicProfile() {
  const container = document.getElementById('public-profile-content');
  if (!container) return;

  if (!currentUser) {
    container.innerHTML = `<div class="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-12 text-center"><div class="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center text-2xl mx-auto mb-5"><i class="fas fa-user-lock"></i></div><h3 class="text-xl font-black text-slate-900">Login untuk melihat Profil</h3><p class="text-sm text-slate-500 mt-2 mb-6">Masuk ke akun Visitor untuk melihat dan memperbarui informasi profil Anda.</p><button onclick="requestPublicProfileLogin()" class="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-bold text-sm"><i class="fas fa-arrow-right-to-bracket"></i> Portal Akses</button></div>`;
    return;
  }

  const menuItems = [
    ['dash', 'Dashboard Utama', 'fa-chart-pie'],
    ['profile', 'Profil Saya', 'fa-user'],
    ['edit', 'Edit Profil', 'fa-user-pen'],
    ['activity', 'Riwayat Aktivitas', 'fa-clock-rotate-left'],
    ['download', 'Riwayat Download', 'fa-download'],
    ['bookmark', 'Bookmark', 'fa-bookmark'],
    ['favorite', 'Favorite', 'fa-heart'],
    ['message', 'Pesan Inbox', 'fa-envelope'],
    ['notif', 'Notifikasi', 'fa-bell'],
    ['documents', 'CV & Lamaran Kerja', 'fa-file-lines'],
    ['settings', 'Pengaturan Akun', 'fa-gear'],
    ['security', 'Keamanan Akun', 'fa-shield-halved'],
    ['password', 'Ganti Password', 'fa-key']
  ];
  const menu = menuItems.map(([tab, label, icon]) => `<button onclick="switchVisitorTab('${tab}')" class="v-btn w-full shrink-0 text-left px-3 py-3 rounded-xl hover:bg-slate-50 transition-colors text-sm font-bold text-slate-600" data-vtab="${tab}"><i class="fas ${icon} w-5 mr-2 text-slate-400"></i>${label}</button>`).join('');

  container.innerHTML = `<div class="space-y-5 animate-fade-in">
    <section class="rounded-2xl sm:rounded-3xl bg-gradient-to-r from-blue-600 to-indigo-600 p-5 sm:p-8 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div><p class="text-xs font-bold uppercase tracking-wider text-blue-100">Dashboard Visitor</p><h3 class="text-2xl font-black mt-1">Halo, ${escapeHtml(safeText(currentUser.FullName, 'Visitor'))}</h3><p class="text-sm text-blue-100 mt-1">Kelola akun dan aktivitas Anda di sini.</p></div>
      <button onclick="handleLogout()" class="inline-flex items-center justify-center gap-2 bg-white/15 hover:bg-white/25 px-4 py-3 rounded-xl font-bold text-sm"><i class="fas fa-right-from-bracket"></i> Logout</button>
    </section>
    <div class="public-visitor-layout">
      <nav class="public-visitor-menu" aria-label="Menu akun Visitor">${menu}<div class="my-1 border-t border-slate-100"></div><button onclick="openHelpCenter()" class="w-full text-left px-3 py-3 rounded-xl hover:bg-blue-50 text-blue-600 font-bold text-sm"><i class="fas fa-book-open w-5 mr-2"></i>Pusat Panduan</button></nav>
      <div id="public-visitor-content" class="public-visitor-content"></div>
    </div>
  </div>`;

  switchVisitorTab('profile');
}

function isVideoMediaUrl(value) {
  const url = safeUrl(value);
  if (!url) return false;
  return /\.(mp4|m4v|webm|ogv|ogg|mov|m3u8)(?:$|[?#])/i.test(url) ||
    /(?:youtube\.com\/(?:watch|embed|shorts)|youtu\.be\/|(?:player\.)?vimeo\.com\/(?:video\/)?\d+)/i.test(url);
}

function buildPublicVideoMarkup(value, className = '') {
  const url = safeUrl(value);
  if (!url) return '';

  let parsed;
  try { parsed = new URL(url); } catch (error) { return ''; }
  const host = parsed.hostname.toLowerCase();
  let embedUrl = '';

  if (host.includes('drive.google.com')) {
    const id = parsed.pathname.match(/\/file\/d\/([^/]+)/)?.[1] || parsed.searchParams.get('id');
    if (id) embedUrl = `https://drive.google.com/file/d/${encodeURIComponent(id)}/preview`;
  } else if (host === 'youtu.be') {
    embedUrl = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(parsed.pathname.slice(1))}`;
  } else if (host.includes('youtube.com')) {
    const id = parsed.searchParams.get('v') || parsed.pathname.match(/\/(?:embed|shorts)\/([^/]+)/)?.[1];
    if (id) embedUrl = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`;
  } else if (host.includes('vimeo.com')) {
    const id = parsed.pathname.match(/\/(\d+)/)?.[1];
    if (id) embedUrl = `https://player.vimeo.com/video/${encodeURIComponent(id)}`;
  }

  if (embedUrl) {
    return `<div class="public-video-frame ${className}"><iframe src="${escapeHtml(embedUrl)}" title="Video" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>`;
  }

  return `<video class="public-video-player ${className}" controls preload="metadata" playsinline><source src="${escapeHtml(url)}">Browser Anda tidak mendukung pemutar video.</video>`;
}

function renderPublicMedia(item, imageValue, className = '') {
  const imageOrMedia = imageValue || item.Image_URL || item.CoverImage_URL || item.Cover_URL || item.Thumbnail_URL;
  const mediaType = String(item.Media_Type || item.MediaType || item.Type || item.Category || '').toLowerCase();
  const explicitVideo = item.Video_URL || item.VideoURL || item.Media_URL || item.MediaURL || (mediaType.includes('video') ? imageOrMedia : '');
  const videoUrl = explicitVideo || (isVideoMediaUrl(imageOrMedia) ? imageOrMedia : '');
  if (videoUrl) return buildPublicVideoMarkup(videoUrl, className);

  const imageUrl = safeImageUrl(imageOrMedia);
  return imageUrl
    ? `<img src="${escapeHtml(imageUrl)}" class="${className}" loading="lazy" alt="${escapeHtml(safeText(item.Title, 'Media'))}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"><div class="${className} public-media-placeholder" style="display:none" aria-hidden="true"><i class="fas fa-image text-3xl"></i></div>`
    : `<div class="${className} public-media-placeholder"><i class="fas fa-photo-film text-3xl"></i></div>`;
}

/* ================================================================
   PUBLIC PORTFOLIO
   ================================================================ */
function renderPublicPortfolio(r) {

  const e =
    document.getElementById(
      'public-portfolio-list'
    );

  if (!e) return;

  const a = (Array.isArray(r) ? r : []).filter(x => {
    const status = String(x.Status || '').trim().toLowerCase();
    return !status || ['publish', 'published', 'active'].includes(status);
  });

  if (!a.length) {

    renderEmpty(
      e,
      'Belum ada project Portfolio yang dipublikasikan. Periksa data pada sheet Portfolio dan pastikan Status bernilai publish atau active.'
    );

    return;
  }

  e.innerHTML =
    a.slice(
      0,
      12
    )
    .map(
      x => {

        const media = renderPublicMedia(x, x.CoverImage_URL || x.Image_URL || x.ImageURL || x.Thumbnail_URL, 'h-48 w-full object-cover rounded-2xl mb-4');
        const link = safeUrl(x.Link || x.Project_URL || x.URL);
        const title = safeText(x.Title || x.Title_ID || x.Title_EN, 'Project');
        const description = safeText(x.Description || x.Description_ID || x.Description_EN || x.Summary);

        return `
          <article class="bg-white p-5 rounded-3xl border shadow-sm flex flex-col">

            ${media}

            <h3 class="font-extrabold">
              ${escapeHtml(title)}
            </h3>

            <p class="text-sm text-slate-500 mt-2 flex-1">
              ${escapeHtml(description)}
            </p>

            ${
              link
                ? `<a
                    href="${escapeHtml(link)}"
                    target="_blank"
                    rel="noopener"
                    class="mt-4 text-blue-600 font-bold text-sm"
                  >
                    Lihat Project
                  </a>`
                : ''
            }

          </article>
        `;
      }
    )
    .join('');
}

/* ================================================================
   PUBLIC CAREER
   ================================================================ */
function renderPublicCareer(r) {

  const e =
    document.getElementById(
      'public-career-content'
    );

  if (!e) return;

  const a =
    (r || []).filter(isRecordPublished);

  if (!a.length) {
    e.className = 'w-full';
    renderEmpty(
      e,
      'Belum ada data Career Center.'
    );

    return;
  }

  e.className =
    'space-y-4';

  e.innerHTML =
    a.map(
      x =>
        `<article class="bg-white p-6 rounded-3xl border shadow-sm">

          <div class="text-xs text-blue-600 font-bold">
            ${escapeHtml(
              safeText(
                x.Year
              )
            )}
          </div>

          <h3 class="font-black text-lg mt-2">
            ${escapeHtml(
              safeText(
                x.Title
              )
            )}
          </h3>

          <p class="text-slate-500 text-sm mt-1">
            ${escapeHtml(
              safeText(
                x.Organization
              )
            )}
          </p>

          <p class="text-slate-500 text-sm mt-2 whitespace-pre-line">
            ${escapeHtml(
              safeText(
                x.Description
              )
            )}
          </p>

        </article>`
    )
    .join('');
}

/* ================================================================
   PUBLIC CONTENT ACTIONS (BLOG & GALLERY)
   ================================================================ */
function publicContentDomKey(contentType, contentId) {
  return `${String(contentType || 'content').toLowerCase()}-${String(contentId || 'item').replace(/[^a-z0-9_-]/gi, '-')}`;
}

function inlineJsArg(value) {
  const json = JSON.stringify(String(value ?? '')).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return escapeHtml(json);
}

function readLocalPublicData(storageKey, fallback = {}) {
  try {
    return JSON.parse(localStorage.getItem(storageKey) || JSON.stringify(fallback));
  } catch (error) {
    return fallback;
  }
}

function writeLocalPublicData(storageKey, value) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(value));
    return true;
  } catch (error) {
    return false;
  }
}

function getPublicLikeStorageKey(contentType, contentId) {
  const userKey = currentUser?.UserID || currentUser?.Email || 'public';
  return `${userKey}:${contentType}:${contentId}`;
}

function getPublicContentId(item, contentType) {
  const keys = contentType === 'Blog'
    ? ['BlogID', 'PostID', 'ID', 'id']
    : ['GalleryID', 'ID', 'id'];
  const value = keys.map(key => item?.[key]).find(Boolean) || item?.Title || 'item';
  return String(value);
}

function isPublicContentBookmarked(contentType, contentId) {
  if (!currentUser) return false;
  const userId = String(currentUser.UserID || currentUser.Email || '');
  return (memoryCache.Bookmarks?.data || []).some(row =>
    String(row.UserID || '') === userId &&
    String(row.ContentID || '') === String(contentId) &&
    String(row.ContentType || '').toLowerCase() === String(contentType).toLowerCase()
  );
}

function updatePublicBookmarkButtons() {
  document.querySelectorAll('.public-bookmark-action').forEach(button => {
    const saved = isPublicContentBookmarked(button.dataset.contentType, button.dataset.contentId);
    button.classList.toggle('is-saved', saved);
    button.setAttribute('aria-pressed', String(saved));
    button.innerHTML = `<i class="fas ${saved ? 'fa-bookmark' : 'fa-bookmark'}" aria-hidden="true"></i><span>${saved ? 'Tersimpan' : 'Simpan'}</span>`;
  });
}

function buildPublicContentActions(item, contentType, contentId, downloadUrl = '', downloadText = '') {
  const title = safeText(item?.Title, contentType);
  const key = publicContentDomKey(contentType, contentId);
  const likeKey = getPublicLikeStorageKey(contentType, contentId);
  const likes = readLocalPublicData('zexraps_public_likes', {});
  const liked = Boolean(likes[likeKey]);
  const baseLikes = Math.max(0, Number(item?.Like_Count || item?.Likes || 0) || 0);
  const saved = isPublicContentBookmarked(contentType, contentId);
  const typeArg = inlineJsArg(contentType);
  const idArg = inlineJsArg(contentId);
  const titleArg = inlineJsArg(title);
  const sectionArg = inlineJsArg(contentType.toLowerCase());
  const downloadUrlArg = inlineJsArg(downloadUrl);
  const downloadTextArg = inlineJsArg(downloadText);

  return `<div class="public-content-actions" aria-label="Aksi konten">
    <button type="button" class="public-content-action public-like-action ${liked ? 'is-liked' : ''}" data-liked="${liked}" data-base-count="${baseLikes}" aria-pressed="${liked}" aria-label="Sukai ${escapeHtml(title)}" onclick="togglePublicContentLike(this, ${typeArg}, ${idArg}, ${titleArg})"><i class="fas fa-heart" aria-hidden="true"></i><span>Like</span><span class="public-action-count" data-like-count>${baseLikes + (liked ? 1 : 0)}</span></button>
    <button type="button" class="public-content-action" aria-label="Komentari ${escapeHtml(title)}" onclick="togglePublicContentComments(this, ${typeArg}, ${idArg})"><i class="fas fa-comment" aria-hidden="true"></i><span>Comment</span></button>
    <button type="button" class="public-content-action" aria-label="Bagikan ${escapeHtml(title)}" onclick="sharePublicContent(${typeArg}, ${idArg}, ${titleArg})"><i class="fas fa-share-nodes" aria-hidden="true"></i><span>Share</span></button>
    <button type="button" class="public-content-action public-bookmark-action ${saved ? 'is-saved' : ''}" data-content-type="${escapeHtml(contentType)}" data-content-id="${escapeHtml(contentId)}" aria-pressed="${saved}" aria-label="Simpan ${escapeHtml(title)}" onclick="savePublicContentBookmark(this, ${typeArg}, ${idArg}, ${titleArg}, ${sectionArg})"><i class="fas fa-bookmark" aria-hidden="true"></i><span>${saved ? 'Tersimpan' : 'Simpan'}</span></button>
    <button type="button" class="public-content-action" aria-label="Unduh ${escapeHtml(title)}" onclick="downloadPublicContent(this, ${typeArg}, ${idArg}, ${titleArg}, ${downloadUrlArg}, ${downloadTextArg})"><i class="fas fa-download" aria-hidden="true"></i><span>Download</span></button>
  </div>
  <section id="public-comments-${key}" class="public-content-comments hidden" aria-label="Komentar untuk ${escapeHtml(title)}">
    <div class="public-comment-list" id="public-comment-list-${key}"></div>
    <label class="sr-only" for="public-comment-input-${key}">Tulis komentar</label>
    <textarea id="public-comment-input-${key}" rows="2" maxlength="1000" placeholder="Tulis komentar..." class="public-comment-input"></textarea>
    <div class="flex justify-end mt-2"><button type="button" class="public-comment-submit" onclick="submitPublicContentComment(${typeArg}, ${idArg}, ${titleArg})"><i class="fas fa-paper-plane mr-2"></i>Kirim Komentar</button></div>
  </section>`;
}

async function recordPublicContentAction(action, contentType, contentId, title, details = '') {
  const user = currentUser?.UserID || currentUser?.Email || currentGuest?.Email || currentGuest?.FullName || 'Public';
  const description = `${contentType} | ${title} | ID: ${contentId}${details ? ` | ${details}` : ''}`;
  try {
    const result = await apiCall('POST', {
      action: 'logActivity',
      user,
      data: { action, description }
    });
    if (currentUser && result?.status === 'success') invalidateCache('System_Logs');
    return result?.status === 'success';
  } catch (error) {
    console.warn(`Gagal mencatat aktivitas ${action}:`, error);
    return false;
  }
}

function togglePublicContentLike(button, contentType, contentId, title) {
  const likes = readLocalPublicData('zexraps_public_likes', {});
  const likeKey = getPublicLikeStorageKey(contentType, contentId);
  const liked = !Boolean(likes[likeKey]);
  likes[likeKey] = liked;
  writeLocalPublicData('zexraps_public_likes', likes);

  const baseCount = Math.max(0, Number(button.dataset.baseCount || 0) || 0);
  button.dataset.liked = String(liked);
  button.classList.toggle('is-liked', liked);
  button.setAttribute('aria-pressed', String(liked));
  const count = button.querySelector('[data-like-count]');
  if (count) count.textContent = String(baseCount + (liked ? 1 : 0));
  recordPublicContentAction(liked ? 'CONTENT_LIKE' : 'CONTENT_UNLIKE', contentType, contentId, title);
}

function readPublicContentComments(contentType, contentId) {
  const comments = readLocalPublicData('zexraps_public_comments', {});
  return Array.isArray(comments[`${contentType}:${contentId}`]) ? comments[`${contentType}:${contentId}`] : [];
}

function renderPublicContentComments(contentType, contentId) {
  const key = publicContentDomKey(contentType, contentId);
  const list = document.getElementById(`public-comment-list-${key}`);
  if (!list) return;
  const comments = readPublicContentComments(contentType, contentId);
  list.innerHTML = comments.length
    ? comments.map(comment => `<article class="public-comment-item"><p class="font-bold text-slate-800">${escapeHtml(comment.name || 'Pengunjung')}</p><p class="text-sm text-slate-600 mt-1 whitespace-pre-wrap">${escapeHtml(comment.text || '')}</p><time class="text-[10px] text-slate-400 mt-2 block">${escapeHtml(comment.date || '')}</time></article>`).join('')
    : '<p class="text-xs text-slate-400 py-2">Belum ada komentar di perangkat ini.</p>';
}

function togglePublicContentComments(button, contentType, contentId) {
  const panel = document.getElementById(`public-comments-${publicContentDomKey(contentType, contentId)}`);
  if (!panel) return;
  const willOpen = panel.classList.contains('hidden');
  panel.classList.toggle('hidden', !willOpen);
  button.setAttribute('aria-expanded', String(willOpen));
  if (willOpen) renderPublicContentComments(contentType, contentId);
}

async function submitPublicContentComment(contentType, contentId, title) {
  const key = publicContentDomKey(contentType, contentId);
  const input = document.getElementById(`public-comment-input-${key}`);
  const text = String(input?.value || '').trim();
  if (!text) return showToast('Tulis komentar terlebih dahulu.', 'warning');

  const comments = readLocalPublicData('zexraps_public_comments', {});
  const comment = {
    name: safeText(currentUser?.FullName || currentGuest?.FullName, 'Pengunjung'),
    text,
    date: new Date().toLocaleString('id-ID')
  };
  const commentKey = `${contentType}:${contentId}`;
  comments[commentKey] = [...(Array.isArray(comments[commentKey]) ? comments[commentKey] : []), comment];
  const savedLocally = writeLocalPublicData('zexraps_public_comments', comments);
  if (input) input.value = '';
  renderPublicContentComments(contentType, contentId);
  const savedToAccount = await recordPublicContentAction('CONTENT_COMMENT', contentType, contentId, title, text);
  if (savedToAccount) showToast('Komentar berhasil dikirim dan tercatat di aktivitas.', 'success');
  else showToast(savedLocally ? 'Komentar tersimpan di perangkat ini.' : 'Komentar belum dapat disimpan.', savedLocally ? 'info' : 'error');
}

async function sharePublicContent(contentType, contentId, title) {
  const shareData = { title, text: `Lihat ${contentType}: ${title}`, url: location.href };
  try {
    if (navigator.share) {
      await navigator.share(shareData);
    } else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(shareData.url);
      showToast('Tautan berhasil disalin.', 'success');
    } else {
      const input = document.createElement('textarea');
      input.value = shareData.url;
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      const copied = document.execCommand('copy');
      input.remove();
      if (!copied) throw new Error('Clipboard tidak tersedia.');
      showToast('Tautan berhasil disalin.', 'success');
    }
    recordPublicContentAction('CONTENT_SHARE', contentType, contentId, title);
  } catch (error) {
    if (error?.name !== 'AbortError') showToast('Tautan tidak dapat dibagikan.', 'error');
  }
}

async function savePublicContentBookmark(button, contentType, contentId, title, section) {
  const action = { action: 'bookmark', contentType, contentId, title, section };
  if (!currentUser) {
    pendingContentAction = action;
    pendingProtectedDocumentsAccess = false;
    switchView('login');
    showToast('Login Visitor diperlukan untuk menyimpan konten.', 'info');
    return;
  }

  const userId = String(currentUser.UserID || currentUser.Email || '');
  if (!userId) return showToast('ID akun Visitor tidak ditemukan.', 'error');
  toggleLoader(true);
  try {
    const result = await getCachedData('Bookmarks', true);
    const rows = result.data || [];
    const existing = rows.some(row =>
      String(row.UserID || '') === userId &&
      String(row.ContentID || '') === String(contentId) &&
      String(row.ContentType || '').toLowerCase() === String(contentType).toLowerCase()
    );
    if (!existing) {
      const response = await apiCall('POST', {
        action: 'insert',
        sheet: 'Bookmarks',
        user: userId,
        data: {
          UserID: userId,
          ContentID: String(contentId),
          ContentType: String(contentType),
          Date: new Date().toISOString(),
          Status: 'bookmark'
        }
      });
      if (response?.status !== 'success') throw new Error(response?.message || 'Bookmark gagal disimpan.');
    }

    const savedRow = {
      UserID: userId,
      ContentID: String(contentId),
      ContentType: String(contentType),
      Date: new Date().toISOString(),
      Status: 'bookmark'
    };
    memoryCache.Bookmarks = { ...result, status: 'success', data: existing ? rows : [...rows, savedRow] };
    cacheTimestamps.Bookmarks = Date.now();
    updatePublicBookmarkButtons();
    showToast(existing ? 'Konten ini sudah ada di Bookmark Visitor.' : 'Konten tersimpan di Bookmark Visitor.', 'success');
  } catch (error) {
    console.error('Gagal menyimpan bookmark:', error);
    showToast(error.message || 'Bookmark gagal disimpan.', 'error');
  } finally {
    toggleLoader(false);
  }
}

function downloadPublicContent(button, contentType, contentId, title, downloadUrl, downloadText) {
  if (!currentUser) {
    pendingContentAction = { action: 'download', contentType, contentId, title, section: contentType.toLowerCase() };
    pendingProtectedDocumentsAccess = false;
    switchView('login');
    showToast('Login Visitor diperlukan untuk mengunduh konten.', 'info');
    return;
  }

  const safeDownloadUrl = safeUrl(downloadUrl);
  const fileBaseName = String(title || contentType).replace(/[^a-z0-9_-]+/gi, '-').replace(/^-|-$/g, '').slice(0, 80) || 'konten';
  let fileExtension = safeDownloadUrl ? '.bin' : '.txt';
  if (safeDownloadUrl) {
    try {
      fileExtension = new URL(safeDownloadUrl, location.href).pathname.match(/\.[a-z0-9]{1,8}$/i)?.[0] || '.bin';
    } catch (error) {}
  }
  const fileName = `${fileBaseName}${fileExtension}`;
  const anchor = document.createElement('a');
  let objectUrl = '';
  if (safeDownloadUrl) {
    anchor.href = safeDownloadUrl;
    anchor.target = '_blank';
    anchor.rel = 'noopener';
    anchor.download = fileName;
  } else {
    const blob = new Blob([`\uFEFF${title}\n\n${downloadText || ''}`], { type: 'text/plain;charset=utf-8' });
    objectUrl = URL.createObjectURL(blob);
    anchor.href = objectUrl;
    anchor.download = fileName;
  }
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  if (objectUrl) setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
  recordPublicContentAction('CONTENT_DOWNLOAD', contentType, contentId, title).then(recorded => {
    showToast(recorded ? 'Unduhan tercatat di Riwayat Download Visitor.' : 'Unduhan dimulai, tetapi gagal dicatat di Riwayat Download.', recorded ? 'success' : 'warning');
  });
}

function completePendingContentAction(action) {
  pendingContentAction = null;
  navigateTo('public', action.section || 'home', true);
  if (action.action === 'bookmark') {
    setTimeout(() => savePublicContentBookmark(null, action.contentType, action.contentId, action.title, action.section), 150);
  } else {
    setTimeout(() => showToast('Login berhasil. Tombol Download sekarang aktif; tekan lagi untuk mengunduh.', 'success'), 150);
  }
}

/* ================================================================
   PUBLIC GALLERY
   ================================================================ */
function formatPublicUploadDate(item) {
  const dateValue = [
    item?.Upload_Date,
    item?.UploadDate,
    item?.Uploaded_At,
    item?.UploadedAt,
    item?.Date_Uploaded,
    item?.Created_At,
    item?.CreatedAt,
    item?.Timestamp,
    item?.Date,
    item?.Tanggal,
    item?.Waktu,
    item?.PublishDate
  ].map(value => String(value || '').trim()).find(Boolean);

  if (!dateValue) return 'Belum tersedia';

  const dmy = dateValue.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  const parsedDate = dmy
    ? new Date(Date.UTC(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1])))
    : new Date(dateValue);
  if (Number.isNaN(parsedDate.getTime())) return safeText(dateValue);

  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta'
  }).format(parsedDate);
}

function publicUploadDateMarkup(item) {
  return `<p class="public-upload-date"><i class="fas fa-calendar-days" aria-hidden="true"></i><span>Tanggal Upload: ${escapeHtml(formatPublicUploadDate(item))}</span></p>`;
}

function renderPublicGallery(r) {

  const e = document.getElementById('public-gallery-content');
  if (!e) return;

  const items = (r || []).filter(isRecordPublished);
  if (!items.length) return renderEmpty(e, 'Belum ada gallery.');

  e.innerHTML = items.map(item => {
    const mediaUrl = safeUrl(item.Video_URL || item.VideoURL || item.Media_URL || item.MediaURL || item.Image_URL);
    const media = renderPublicMedia(item, item.Image_URL, 'w-full h-64 object-cover');
    const title = safeText(item.Title, 'Gallery');
    const description = safeText(item.Description);
    const id = getPublicContentId(item, 'Gallery');
    return `<article class="bg-white rounded-3xl border shadow-sm overflow-hidden public-content-card">
      ${media}
      <div class="p-5">
        <h3 class="font-black">${escapeHtml(title)}</h3>
        <p class="text-sm text-slate-500 mt-2 whitespace-pre-line">${escapeHtml(description)}</p>
        ${publicUploadDateMarkup(item)}
        ${buildPublicContentActions(item, 'Gallery', id, mediaUrl, description || title)}
      </div>
    </article>`;
  }).join('');
  updatePublicBookmarkButtons();
}

/* ================================================================
   PUBLIC BLOG
   ================================================================ */
function renderPublicBlog(r) {

  const e = document.getElementById('public-blog-content');
  if (!e) return;

  const items = (r || []).filter(isRecordPublished);
  if (!items.length) return renderEmpty(e, 'Belum ada artikel blog.');

  e.innerHTML = items.map(item => {
    const title = safeText(item.Title, 'Blog');
    const body = safeText(item.Excerpt || item.Content);
    const downloadText = safeText(item.Content || item.Excerpt || body);
    const cover = renderPublicMedia(item, item.CoverImage_URL || item.Image_URL || item.Cover_URL || item.Thumbnail_URL, 'w-full h-56 object-cover rounded-2xl mb-5');
    const downloadUrl = safeUrl(item.Download_URL || item.File_URL || item.Attachment_URL || item.Document_URL || item.Video_URL || item.VideoURL || item.Media_URL || item.MediaURL);
    const id = getPublicContentId(item, 'Blog');
    return `<article class="bg-white p-6 rounded-3xl border shadow-sm public-content-card">
      ${cover}
      <h3 class="font-black text-xl mt-2">${escapeHtml(title)}</h3>
      <p class="text-sm text-slate-500 mt-3 whitespace-pre-line">${escapeHtml(body)}</p>
      ${publicUploadDateMarkup(item)}
      ${buildPublicContentActions(item, 'Blog', id, downloadUrl, downloadText || title)}
    </article>`;
  }).join('');
  updatePublicBookmarkButtons();
}

/* ================================================================
   PUBLIC DOCUMENTS
   ================================================================ */
function renderPublicDocuments(r) {

  const e =
    document.getElementById(
      'public-documents-content'
    );

  if (!e) return;

  const rows =
    (currentUser ? r : []).filter(isRecordPublished);

  const protectedRows =
    rows.filter(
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

  const normalRows =
    rows.filter(
      x =>
        !protectedRows.includes(x)
    );

  const protectedCard =
    `<div class="protected-card mb-6">

      <div class="flex items-start gap-4">

        <div class="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center shrink-0">
          <i class="fas fa-shield-halved"></i>
        </div>

        <div class="flex-1">

          <h3 class="font-black text-xl">
            CV & Lamaran Kerja
          </h3>

          <p class="text-sm text-blue-100 mt-2">
            Login terlebih dahulu, lalu selesaikan verifikasi wajah untuk membuka CV dan dokumen lamaran kerja.
          </p>

          <button
            onclick="requestProtectedDocuments()"
            class="mt-5 bg-white text-slate-900 px-5 py-3 rounded-xl font-black text-xs"
          >
            ${
              currentUser
                ? 'Lanjutkan Verifikasi'
                : 'Login untuk Membuka'
            }
          </button>

        </div>

      </div>

    </div>`;

  const normal =
    normalRows
      .map(
        x => {

          const u =
            safeUrl(
              x.File_URL
            );

          return `
            <article class="bg-white p-5 rounded-3xl border shadow-sm">

              <div class="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <i class="fas fa-file-lines"></i>
              </div>

              <h3 class="font-black mt-4">
                ${escapeHtml(
                  safeText(
                    x.Title,
                    'Dokumen'
                  )
                )}
              </h3>

              <p class="text-sm text-slate-500 mt-2">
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
                      class="inline-flex mt-4 bg-blue-600 text-white px-4 py-2 rounded-xl text-xs font-bold"
                    >
                      Buka Dokumen
                    </a>`
                  : ''
              }

            </article>
          `;
        }
      )
      .join('');

  e.className = 'space-y-6';
  e.innerHTML =
    protectedCard +
    (
      normal
        ? `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            ${normal}
          </div>`
        : ''
    );
}

/* ================================================================
   CHAT GLOBAL & PRIBADI DI BAGIAN KONTEN
   ================================================================ */
async function renderPublicContact(r) {
    const e = document.getElementById('public-chat-content') || document.getElementById('public-contact-content');
    if (!e) return;
    e.className = 'public-chat-content';

    if (!getChatIdentity()) {
        e.innerHTML = `<div class="public-chat-prompt"><i class="fas fa-comments text-5xl text-emerald-500 mb-4"></i><h2 class="text-xl font-black mb-2 text-slate-800">Chat Global &amp; Pribadi</h2><p class="text-sm text-slate-500 mb-5">Isi buku tamu untuk bergabung ke chat global dan mendapatkan kontak chat pribadi.</p><button onclick="navigateTo('attendance')" class="bg-emerald-500 hover:bg-emerald-600 text-white px-5 py-3 rounded-xl font-bold text-sm shadow-lg">Isi Buku Tamu</button></div>`;
        return;
    }
    
    e.innerHTML = `<div class="w-full h-full min-h-0">${buildChatUI('public')}</div>`;
    activeChatRoom = GLOBAL_CHAT_ROOM;
    switchChatRoom(activeChatRoom);
    await renderMemberChatRooms();
    if (typeof chatSyncTimer !== 'undefined' && chatSyncTimer) clearInterval(chatSyncTimer);
    chatSyncTimer = setInterval(syncChatMessages, 5000);
}

/* ================================================================
   DYNAMIC MENU
   ================================================================ */
async function renderDynamicMenu() {
  const res = await getCachedData('Dynamic_Menu');
  const allRows = (res.data || []).slice().sort((a, b) => Number(a.Position || 0) - Number(b.Position || 0));
  const rows = allRows.filter(row => isFooterRecordActive(row));

  const desktop = document.getElementById('public-desktop-menu');
  const mobile = document.getElementById('mobile-menu');
  const footerSiteMap = document.getElementById('footer-site-map');

  const coreItems = PUBLIC_CORE_MENU_ITEMS.map(item => ({ ...item }));
  const coreKeys = new Set(coreItems.map(item => item.key));
  const coreOverrides = new Map();
  allRows.forEach(row => {
    if (isFooterMenuSection(row.Section)) return;
    const key = getPublicCoreMenuKey(row.Section);
    if (key) coreOverrides.set(key, row);
  });
  const managedCoreItems = coreItems.map(item => {
    const override = coreOverrides.get(item.key);
    if (!override) return item;
    if (!isFooterRecordActive(override)) return null;
    const icon = safeText(override.Icon, item.icon);
    return {
      ...item,
      label: safeText(override.Label, item.label),
      icon: /^[a-z0-9\s-]+$/i.test(icon) ? icon : item.icon,
      position: Number(override.Position || item.position)
    };
  }).filter(Boolean);
  const excludedKeys = new Set(['career', 'careertimeline', 'chat', 'contact', 'cv', 'cvlamaran', 'cvdanlamarankerja', 'cv&lamarankerja', 'lamaran']);
  const customItems = rows.map(row => {
    const rawSection = String(row.Section || '').trim();
    if (isFooterMenuSection(rawSection)) return null;
    const normalizedKey = normalizeDynamicMenuSection(rawSection);
    const key = rawSection.toLowerCase().replace(/_/g, ' ');
    const label = safeText(row.Label, rawSection || 'Menu');
    const url = safeUrl(row.URL);
    if (!normalizedKey || excludedKeys.has(normalizedKey) || coreKeys.has(normalizedKey) || getPublicCoreMenuKey(rawSection)) return null;
    const icon = safeText(row.Icon, 'fa-link');
    return { key, label, icon: /^[a-z0-9\s-]+$/i.test(icon) ? icon : 'fa-link', url, position: Number(row.Position || 100) };
  }).filter(Boolean);

  const items = [...managedCoreItems, ...customItems].sort((a, b) => Number(a.position || 0) - Number(b.position || 0));
  const build = (isMobile, isFooter = false) => items.map(item => {
    const icon = `<i class="fas ${item.icon}" aria-hidden="true"></i>`;
    const accessibilityLabel = escapeHtml(item.label);
    const isActive = item.key === currentPublicSection;
    const baseClass = isFooter ? 'footer-nav-icon' : (isMobile ? 'mobile-menu-custom' : 'nav-btn nav-icon-btn');
    const itemClass = isActive ? `${baseClass} active${!isFooter && !isMobile ? ' text-blue-600' : ''}` : baseClass;
    if (item.url) {
      return `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener" class="${itemClass}" aria-label="${accessibilityLabel}" title="${accessibilityLabel}">${icon}<span class="sr-only">${accessibilityLabel}</span></a>`;
    }
    return `<button onclick="switchPublicSection(this.dataset.sec)" data-sec="${escapeHtml(item.key)}" aria-label="${accessibilityLabel}" title="${accessibilityLabel}" class="${itemClass}">${icon}<span class="sr-only">${accessibilityLabel}</span></button>`;
  }).join('');

  if (desktop) desktop.innerHTML = build(false);
  if (mobile) mobile.innerHTML = build(true);
  if (footerSiteMap) footerSiteMap.innerHTML = build(false, true);
}
/* ================================================================
   PUBLIC BANNERS
   ================================================================ */
function renderPublicBanners() {

  const slot =
    document.getElementById(
      'public-banner-slot'
    );

  if (!slot) return;

  const rows =
    (
      memoryCache.Banners?.data ||
      []
    )
    .filter(isRecordPublished)
    .sort(
      (a, b) =>
        Number(
          a.Position || 0
        ) -
        Number(
          b.Position || 0
        )
    );

  if (!rows.length) {

    slot.classList.add(
      'hidden'
    );

    slot.innerHTML = '';

    return;
  }

  slot.classList.remove(
    'hidden'
  );

  slot.innerHTML =
    rows
      .map(
        x => {

          const img =
            safeImageUrl(
              x.Image_URL
            );

          const u =
            safeUrl(
              x.Button_URL
            );

          return `
            <article class="public-banner">

              ${
                img
                  ? `<img
                      src="${escapeHtml(img)}"
                      alt=""
                      onerror="this.style.display='none'"
                    >`
                  : ''
              }

              <div class="p-5">

                <h3 class="font-black text-lg">
                  ${escapeHtml(
                    safeText(
                      x.Title
                    )
                  )}
                </h3>

                <p class="text-sm text-slate-500 mt-2">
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
                        class="inline-flex mt-4 bg-blue-600 text-white px-4 py-2 rounded-xl text-xs font-bold"
                      >
                        ${escapeHtml(
                          safeText(
                            x.Button_Text,
                            'Buka'
                          )
                        )}
                      </a>`
                    : ''
                }

              </div>

            </article>
          `;
        }
      )
      .join('');
}

/* ================================================================
   PUBLIC POPUP
   ================================================================ */
function renderPublicPopup() {

  const root =
    document.getElementById(
      'public-popup-root'
    );

  if (!root) return;

  const rows =
    (
      memoryCache.Popups?.data ||
      []
    )
    .filter(isRecordPublished);

  const now =
    new Date();

  const active =
    rows.find(
      x => {

        const a =
          x.StartDate
            ? new Date(
                x.StartDate
              )
            : null;

        const b =
          x.EndDate
            ? new Date(
                x.EndDate
              )
            : null;

        return (
          (!a ||
            isNaN(a) ||
            now >= a) &&
          (!b ||
            isNaN(b) ||
            now <= b)
        );
      }
    );

  const popupKey = 'zexraps_popup_' + (active?.PopupID || active?.ID || active?.Title || '');
  if (
    !active ||
    sessionStorage.getItem(popupKey)
  ) {
    return;
  }
  activePopupStorageKey = popupKey;

  const img =
    safeImageUrl(
      active.Image_URL
    );

  const u =
    safeUrl(
      active.Button_URL
    );

  root.classList.remove(
    'hidden'
  );

  root.innerHTML =
    `<div
      class="public-popup-overlay"
      onclick="closePublicPopup()"
    >

      <div
        class="public-popup-card"
        onclick="event.stopPropagation()"
      >

        ${
          img
            ? `<img
                src="${escapeHtml(img)}"
                class="w-full max-h-64 object-cover"
                alt=""
                onerror="this.style.display='none'"
              >`
            : ''
        }

        <div class="p-7">

          <div class="flex justify-between gap-4">

            <h3 class="text-xl font-black text-slate-900">
              ${escapeHtml(
                safeText(
                  active.Title
                )
              )}
            </h3>

            <button
              onclick="closePublicPopup()"
              class="text-slate-400 text-xl"
            >
              &times;
            </button>

          </div>

          <div class="text-sm text-slate-600 mt-4 whitespace-pre-line">
            ${escapeHtml(
              safeText(
                active.Content
              )
            )}
          </div>

          ${
            u
              ? `<a
                  href="${escapeHtml(u)}"
                  target="_blank"
                  rel="noopener"
                  class="inline-flex mt-6 bg-blue-600 text-white px-5 py-3 rounded-xl font-bold text-sm"
                >
                  ${escapeHtml(
                    safeText(
                      active.Button_Text,
                      'Lanjutkan'
                    )
                  )}
                </a>`
              : ''
          }

        </div>

      </div>

    </div>`;
}

function closePublicPopup() {

  const root =
    document.getElementById(
      'public-popup-root'
    );

  if (root) {

    root.classList.add(
      'hidden'
    );

    root.innerHTML = '';
  }

  if (activePopupStorageKey) {
    sessionStorage.setItem(activePopupStorageKey, '1');
    activePopupStorageKey = '';
  }
}

/* ================================================================
   RESET UI KAMERA & AUTH PANEL (BUG 3 FIXED)
   ================================================================ */
