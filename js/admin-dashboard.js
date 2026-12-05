const ADMIN_STATS_DATE_FIELDS = new Set([
   'timestamp', 'waktu', 'tanggal', 'date', 'created', 'createdat', 'createdon',
   'createddate', 'datecreated', 'registered', 'registeredat', 'registeredon',
   'registereddate', 'registrationdate', 'registrationat', 'registrationdatetime',
   'dateregistered', 'signupat', 'signupdate', 'joinedat', 'visitdate',
   'attendanceat', 'attendanceon', 'tanggaldaftar', 'tanggalpendaftaran',
   'waktudaftar', 'tanggalregistrasi', 'tanggalregistrasiakun', 'tanggaldibuat',
   'tanggalmasuk', 'tanggalkunjungan', 'waktukunjungan', 'waktupendaftaran'
]);

function getWaktu(item) {
   const record = item && typeof item === 'object' ? item : {};
   const knownValue = record.Timestamp ||
      record.Waktu ||
      record.Tanggal ||
      record.Date ||
      record.CreatedAt ||
      record.Created_At ||
      record.CreatedOn ||
      record.Created_On ||
      record.CreatedDate ||
      record.Created_Date ||
      record.RegisteredAt ||
      record.Registered_At ||
      record.RegisteredOn ||
      record.Registered_On ||
      record.RegisteredDate ||
      record.Registered_Date ||
      record.RegistrationDate ||
      record.Registration_Date ||
      record.WAKTU ||
      record.TANGGAL ||
      record.Tanggal_Daftar ||
      record.Tanggal_Pendaftaran ||
      record.Tanggal_Registrasi ||
      record.Tanggal_Dibuat ||
      record.Tanggal_Masuk ||
      record.Tanggal_Kunjungan ||
      record.Waktu_Daftar ||
      record.Waktu_Pendaftaran ||
      record.Waktu_Kunjungan;
   if (knownValue) return knownValue;

   const matchingDateField = Object.entries(record).find(([key, value]) =>
      ADMIN_STATS_DATE_FIELDS.has(key.toLowerCase().replace(/[^a-z0-9]/g, '')) &&
      value !== null && value !== undefined && value !== ''
   );
   return matchingDateField ? matchingDateField[1] : 'Tanpa Tanggal';
}

function buildAccordionList(dataArray, type) {
   const records = Array.isArray(dataArray) ? dataArray.filter(item => item && typeof item === 'object') : [];
   if (!records.length) return '<div class="p-6 text-center text-slate-400 text-sm">Belum ada data.</div>';
   
   const grouped = {};
   records.forEach(item => {
       const rawWaktu = getWaktu(item);
       let tgl = 'Tanpa Tanggal';
       if (rawWaktu !== 'Tanpa Tanggal') {
           tgl = String(rawWaktu).split(' ')[0].split(',')[0].split('T')[0]; 
       }
       if (!grouped[tgl]) grouped[tgl] = [];
       grouped[tgl].push({...item, rawWaktu});
   });

   let html = '';
   Object.keys(grouped).forEach((date, index) => {
       const isFirst = index === 0; 
       const accId = `acc-${type}-${index}-${Math.floor(Math.random() * 1000)}`;
       const colorTeks = type === 'tamu' ? 'text-emerald-600' : (type === 'log' ? 'text-indigo-600' : 'text-blue-600');
       const colorBg = type === 'tamu' ? 'bg-emerald-100 text-emerald-700' : (type === 'log' ? 'bg-indigo-100 text-indigo-700' : 'bg-blue-100 text-blue-700');

       html += `
       <div class="border-b border-slate-200 last:border-0">
           <button onclick="document.getElementById('${accId}').classList.toggle('hidden')" class="w-full bg-slate-50/80 p-3.5 flex justify-between items-center hover:bg-slate-100 transition-colors sticky top-0 z-10 backdrop-blur-md">
               <span class="text-xs font-black text-slate-700 flex items-center gap-2"><i class="fas fa-calendar-day ${colorTeks}"></i> ${escapeHtml(date)}</span>
               <span class="${colorBg} px-2 py-0.5 rounded-full text-[10px] font-black">${grouped[date].length} Data</span>
           </button>
           <div id="${accId}" class="${isFirst ? '' : 'hidden'} divide-y divide-slate-50">
       `;

       grouped[date].forEach(item => {
           let nama = item.Nama || item.FullName || item.Username || 'Anonim';
           let detail = '';
           
           if (type === 'tamu') {
               detail = item.Umur || item.Age ? `${item.Umur || item.Age} thn` : 'Pengunjung';
           } else if (type === 'akun') {
               const umur = item.Umur || item.Age ? `${item.Umur || item.Age} thn` : '';
               const gender = item.Gender || item.Jenis_Kelamin || '';
               const negara = item.Negara || item.Country || item.Location || '';
               detail = [umur, gender, negara].filter(Boolean).join(' • ') || 'Pengguna Baru';
           } else if (type === 'log') {
               nama = item.Action || 'Aktivitas';
               detail = item.Description || '-';
           }

           const colorIkon = type === 'tamu' ? 'bg-emerald-100 text-emerald-600' : (type === 'log' ? 'bg-indigo-100 text-indigo-600' : 'bg-blue-100 text-blue-600');
           const jam = String(item.rawWaktu).replace(date, '').trim() || String(item.rawWaktu); 

           html += `
               <div class="p-3 hover:bg-blue-50/50 transition-colors flex justify-between items-center gap-3 pl-6">
                   <div class="flex items-center gap-3 overflow-hidden">
                       <div class="h-8 w-8 rounded-full ${colorIkon} flex items-center justify-center font-bold text-xs shrink-0">${escapeHtml(String(nama).charAt(0).toUpperCase())}</div>
                       <div class="truncate">
                           <h4 class="font-bold text-slate-800 text-xs truncate">${escapeHtml(nama)}</h4>
                           <p class="text-[10px] text-slate-500 truncate">${escapeHtml(detail)}</p>
                       </div>
                   </div>
                   <div class="text-[9px] font-bold text-slate-500 text-right shrink-0 whitespace-nowrap bg-white border border-slate-200 px-1.5 py-0.5 rounded shadow-sm">${escapeHtml(jam)}</div>
               </div>
           `;
       });
       html += `</div></div>`;
   });
   return html;
  }

/* ================================================================
   ADMIN DASHBOARD UTAMA (STATISTIK LENGKAP & RESPONSIF)
   ================================================================ */
let adminStatsSyncTimer = null;

function scheduleAdminStatsSync() {
  if (adminStatsSyncTimer) clearTimeout(adminStatsSyncTimer);
  adminStatsSyncTimer = setTimeout(() => {
    adminStatsSyncTimer = null;
    if (activeModule !== 'admin-dash' || activeAdminSection !== 'home') return;
    if (document.visibilityState !== 'visible') {
      scheduleAdminStatsSync();
      return;
    }
    renderAdminDashboardStats(true);
  }, 60000);
}

async function renderAdminDashboardStats(silentRefresh = false) {
  if (adminStatsSyncTimer) {
    clearTimeout(adminStatsSyncTimer);
    adminStatsSyncTimer = null;
  }
  stopAdminChatSync();
  activeModule = 'admin-dash';
  activeAdminSection = 'home';
  updateAdminBottomNav('home');
  
  // Atur visibilitas panel agar rapi
  const tablePanel = document.getElementById('table-panel');
  const welcomePanel = document.getElementById('welcome-panel');
  document.getElementById('admin-live-chat-panel')?.remove();
  if (tablePanel) tablePanel.classList.add('hidden');
  if (!welcomePanel) return;
  welcomePanel.classList.remove('hidden');

  if (welcomePanel && !silentRefresh) {
      welcomePanel.innerHTML = `
          <div class="w-full py-24 flex flex-col items-center justify-center text-slate-400 animate-pulse bg-white rounded-3xl border border-slate-100 shadow-sm">
              <i class="fas fa-chart-pie fa-spin text-5xl text-indigo-500 mb-4"></i>
              <p class="font-bold text-lg">Memuat Statistik Sistem...</p>
          </div>
      `;
  }

  try {
      const metricResults = await Promise.allSettled([
          getCachedData('Visitor_Attendance', true),
          getCachedData('Users', true),
          getCachedData('System_Logs', true),
          getCachedData('Visitor_Consents', true)
      ]);

      const [att, users, logs, consentRecords] = metricResults;
      const metricData = result => result.status === 'fulfilled' && Array.isArray(result.value.data)
          ? result.value.data
          : null;
      const attendanceRows = metricData(att);
      const userRows = metricData(users);
      const logRows = metricData(logs);
      const consentRows = metricData(consentRecords);
      const totalVisitor = attendanceRows ? attendanceRows.length : '—';
      const totalUsers = userRows
          ? userRows.filter(user => String(user?.Role || '').toLowerCase() !== 'superadmin').length
          : '—';
      const totalLogs = logRows ? logRows.length : '—';
      const totalConsents = consentRows ? consentRows.length : '—';
      const failedMetrics = metricResults
          .map((result, index) => result.status === 'rejected'
              ? ['Buku Tamu', 'Akun Visitor', 'Log Sistem', 'Persetujuan Legal'][index]
              : '')
          .filter(Boolean);

      // Desain UI Dashboard yang Bersih, Responsif Mobile/Desktop & Efisien
      welcomePanel.innerHTML = `
          <div class="space-y-6 animate-fade-in w-full max-w-full overflow-hidden p-1">
              
              <!-- Header Selamat Datang -->
              <div class="bg-gradient-to-r from-indigo-600 to-blue-600 rounded-3xl p-6 md:p-10 text-white shadow-xl relative overflow-hidden">
                  <div class="absolute -top-24 -right-24 w-64 h-64 bg-white/10 rounded-full blur-3xl"></div>
                  <div class="relative z-10">
                      <h2 class="text-3xl font-black mb-2">Dashboard Utama</h2>
                      <p class="text-indigo-100 text-sm md:text-base max-w-xl leading-relaxed">
                          Selamat datang di pusat kendali, <b>${escapeHtml(currentUser?.FullName || 'Admin')}</b>. 
                          Pantau statistik pengunjung dan kelola seluruh konten website secara realtime dari sini.
                      </p>
                  </div>
              </div>

              <!-- Grid Statistik -->
              <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
                  <div class="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm flex items-center gap-5 hover:shadow-md transition-shadow">
                      <div class="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-500 flex items-center justify-center text-2xl shrink-0"><i class="fas fa-eye"></i></div>
                      <div>
                          <p class="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Pengunjung</p>
                          <h4 class="text-3xl font-black text-slate-800 mt-1">${totalVisitor}</h4>
                      </div>
                  </div>
                  <div class="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm flex items-center gap-5 hover:shadow-md transition-shadow">
                      <div class="w-16 h-16 rounded-2xl bg-blue-50 text-blue-500 flex items-center justify-center text-2xl shrink-0"><i class="fas fa-users"></i></div>
                      <div>
                          <p class="text-xs font-bold text-slate-400 uppercase tracking-wider">Akun Terdaftar</p>
                          <h4 class="text-3xl font-black text-slate-800 mt-1">${totalUsers}</h4>
                      </div>
                  </div>
                  <div class="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm flex items-center gap-5 hover:shadow-md transition-shadow">
                      <div class="w-16 h-16 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center text-2xl shrink-0"><i class="fas fa-shield-halved"></i></div>
                      <div>
                          <p class="text-xs font-bold text-slate-400 uppercase tracking-wider">Log Sistem</p>
                          <h4 class="text-3xl font-black text-slate-800 mt-1">${totalLogs}</h4>
                      </div>
                  </div>
                  <button type="button" onclick="loadAdminModule('Visitor_Consents')" class="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm flex items-center gap-5 hover:shadow-md hover:border-amber-200 transition-all text-left">
                      <div class="w-16 h-16 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center text-2xl shrink-0"><i class="fas fa-file-signature"></i></div>
                      <div>
                          <p class="text-xs font-bold text-slate-400 uppercase tracking-wider">Persetujuan Legal</p>
                          <h4 class="text-3xl font-black text-slate-800 mt-1">${totalConsents}</h4>
                      </div>
                  </button>
              </div>
              ${failedMetrics.length ? `<p class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">Sebagian statistik tidak dapat dimuat: ${escapeHtml(failedMetrics.join(', '))}. Coba muat ulang.</p>` : ''}

          </div>
      `;
      scheduleAdminStatsSync();
  } catch (err) {
      console.error('Gagal memuat statistik dashboard admin:', err);
      if (welcomePanel) {
          welcomePanel.innerHTML = '<div class="p-6 bg-rose-50 text-rose-600 font-bold rounded-2xl text-center">Gagal memuat statistik.</div>';
      }
      scheduleAdminStatsSync();
  }
}

/* ================================================================
   FOOTER DINAMIS (OTOMATIS BERADA DI PALING BAWAH HALAMAN)
   ================================================================ */
async function renderDynamicFooter() {
  const footer = document.getElementById('main-footer');
  const pubView = document.getElementById('view-public');
  if (!footer || !pubView) return;

  pubView.classList.add('flex', 'flex-col');
  if (footer.parentElement !== pubView) pubView.appendChild(footer);
  footer.classList.remove('hidden');

  const siteName = document.getElementById('footer-site-name');
  const aboutText = document.getElementById('footer-about-text');
  const contactInfo = document.getElementById('footer-contact-info');
  const socialLinks = document.getElementById('footer-social-links');
  const cooperationLinks = document.getElementById('footer-cooperation-links');
  const productLinks = document.getElementById('footer-product-links');
  if (siteName) siteName.textContent = document.title || 'Riba Prea Apriansa';
  if (contactInfo) contactInfo.innerHTML = '<p>Email not provided</p><p>Address not provided</p>';
  if (socialLinks) socialLinks.innerHTML = '';
  if (cooperationLinks) cooperationLinks.innerHTML = '<p class="footer-empty-message">Informasi kerjasama segera hadir.</p>';
  if (productLinks) productLinks.innerHTML = renderFooterProducts([]);

    try {
    const [contactResult, homeResult, socialResult] = await Promise.allSettled([
      getCachedData('Contact'),
      getCachedData('Home'),
      getCachedData('Dynamic_Menu')
    ]);
    if (contactResult.status === 'rejected') throw contactResult.reason;

    const contacts = contactResult.value.data || [];
    const contact = contacts.find(isRecordPublished) || contacts[0] || {};
    const homes = homeResult.status === 'fulfilled' ? homeResult.value.data || [] : [];
    const home = homes.find(isRecordPublished) || homes[0] || {};
    const footerYear = document.getElementById('footer-year');
    if (footerYear) footerYear.textContent = String(new Date().getFullYear());
    const socialRows = socialResult.status === 'fulfilled' ? socialResult.value.data || [] : [];
    const socialRecords = new Map();
    socialRows.forEach(row => {
      const key = getFooterSocialKey(row.Section);
      if (key) socialRecords.set(key, row);
    });

    if (siteName) siteName.textContent = safeText(home.Site_Name, document.title || 'Riba Prea Apriansa');
    if (aboutText) aboutText.textContent = safeText(home.Description || home.Subtitle, 'Portfolio and professional updates.');

    const email = safeText(contact.Email);
    const phone = safeText(contact.WhatsApp);
    const address = safeText(contact.Address);
    const emailMarkup = email
      ? `<p><i class="fas fa-envelope w-5 text-slate-500 mr-2"></i><a href="mailto:${escapeHtml(email)}" class="footer-nav-link">${escapeHtml(email)}</a></p>`
      : '<p>Email not provided</p>';
    const phoneDigits = phone.replace(/\D/g, '');
    const phoneMarkup = phone
      ? `<p><i class="fas fa-phone w-5 text-slate-500 mr-2"></i>${phoneDigits ? `<a href="tel:${phoneDigits}" class="footer-nav-link">${escapeHtml(phone)}</a>` : escapeHtml(phone)}</p>`
      : '';
    const addressMarkup = address
      ? `<p class="flex items-start"><i class="fas fa-location-dot w-5 text-slate-500 mr-2 mt-1"></i><span>${escapeHtml(address)}</span></p>`
      : '<p>Address not provided</p>';
    if (contactInfo) contactInfo.innerHTML = `${emailMarkup}${phoneMarkup}${addressMarkup}`;

    if (socialLinks) {
      socialLinks.innerHTML = FOOTER_SOCIAL_LINKS.map(link => {
        const record = socialRecords.get(link.key);
        const recordStatus = String(record?.Status || '').toLowerCase();
        const recordIsActive = record && (!recordStatus || recordStatus === 'publish' || recordStatus === 'active');
        const rawUrl = record
          ? (recordIsActive ? record.URL : '')
          : (link.contactKey ? contact[link.contactKey] : '');
        const url = safeUrl(rawUrl);
        const icon = `<i class="${escapeHtml(link.iconClass)}" aria-hidden="true"></i>`;
        const style = `--social-brand-color:${link.brandColor}`;
        return url
          ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(link.label)}" title="${escapeHtml(link.label)}" data-brand="${link.key}" style="${style}" class="footer-social-link">${icon}</a>`
          : `<span role="img" aria-label="${escapeHtml(link.label)}" title="Tautan ${escapeHtml(link.label)} belum diatur" data-brand="${link.key}" style="${style}" class="footer-social-link footer-social-link-unconfigured">${icon}</span>`;
      }).join('');
    }

    if (cooperationLinks) {
      cooperationLinks.innerHTML = renderFooterCooperationLogos(getFooterCooperationGroups(socialRows));
    }

    if (productLinks) productLinks.innerHTML = renderFooterProducts(socialRows);
  } catch (error) {
    console.warn('Footer ditampilkan dengan data fallback:', error);
  }
}

function renderFooterCooperationLogos(groups) {
  if (!groups.length) return '<p class="footer-empty-message">Informasi kerjasama segera hadir.</p>';

  return groups.map(group => {
    const initials = safeText(group.name, 'CO')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(word => word.charAt(0))
      .join('')
      .toUpperCase() || 'CO';
    const fallback = `<span class="footer-cooperation-logo-fallback${group.logoUrl ? ' is-hidden' : ''}">${escapeHtml(initials)}</span>`;
    const image = group.logoUrl
      ? `<img src="${escapeHtml(group.logoUrl)}" alt="Logo ${escapeHtml(group.name)}" loading="lazy" onerror="this.classList.add('is-hidden');this.nextElementSibling.classList.remove('is-hidden')">`
      : '';
    return `<div class="footer-cooperation-item">
      <button type="button" class="footer-cooperation-logo" onclick="openFooterCooperation('${escapeHtml(group.key)}')" aria-label="Lihat dokumen kerjasama ${escapeHtml(group.name)}" title="${escapeHtml(group.name)}">${image}${fallback}</button>
    </div>`;
  }).join('');
}

function renderFooterProducts(rows) {
  const chatShortcut = `<button type="button" class="footer-product-icon" data-brand="chat" style="--product-brand-color:#10b981" onclick="switchPublicSection('chat')" aria-label="Chat Global dan Pribadi" title="Chat Global dan Pribadi"><i class="fas fa-comments" aria-hidden="true"></i></button>`;
  const productLinks = (rows || [])
    .filter(record => {
      const key = getFooterProductKey(record.Section);
      return key && key !== 'chat' && isFooterRecordActive(record);
    })
    .sort((a, b) => Number(a.Position || 0) - Number(b.Position || 0))
    .map(record => {
    const label = safeText(record.Label, '');
    const url = safeUrl(record.URL);
    if (!label || !url) return '';

    const iconValue = safeText(record.Icon, '');
    const iconUrl = safeImageUrl(iconValue);
    const iconClass = !iconUrl && /^[a-z0-9\s-]+$/i.test(iconValue) ? iconValue : 'fas fa-box-open';
    const logo = iconUrl
      ? `<img class="footer-product-logo-image" src="${escapeHtml(iconUrl)}" alt="" loading="lazy" onerror="this.classList.add('is-hidden');this.nextElementSibling.classList.remove('is-hidden')"><i class="footer-product-icon-glyph is-hidden fas fa-box-open" aria-hidden="true"></i>`
      : `<i class="footer-product-icon-glyph ${escapeHtml(iconClass)}" aria-hidden="true"></i>`;
    return `<a class="footer-product-icon" data-brand="product" style="--product-brand-color:#2563eb" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}">${logo}</a>`;
  })
  .join('');
  return chatShortcut + productLinks;
}

async function openFooterCooperation(companyKey) {
  let rows = memoryCache.Dynamic_Menu?.data || [];
  if (!rows.length) {
    try {
      const result = await getCachedData('Dynamic_Menu');
      rows = result.data || [];
    } catch (error) {
      showToast('Informasi kerjasama tidak dapat dimuat.', 'error');
      return;
    }
  }

  const company = getFooterCooperationGroups(rows).find(item => item.key === companyKey);
  const modal = document.getElementById('footer-cooperation-modal');
  const title = document.getElementById('footer-cooperation-modal-title');
  const content = document.getElementById('footer-cooperation-modal-content');
  if (!company || !modal || !title || !content) return;

  title.textContent = company.name;
  content.innerHTML = [
    company.mouUrl
      ? `<a class="footer-cooperation-action" href="${escapeHtml(company.mouUrl)}" target="_blank" rel="noopener noreferrer"><i class="fas fa-file-signature" aria-hidden="true"></i><span><strong>Dokumen MoU</strong><small>Buka dokumen kerjasama</small></span><i class="fas fa-arrow-up-right-from-square ml-auto" aria-hidden="true"></i></a>`
      : '',
    company.websiteUrl
      ? `<a class="footer-cooperation-action" href="${escapeHtml(company.websiteUrl)}" target="_blank" rel="noopener noreferrer"><i class="fas fa-globe" aria-hidden="true"></i><span><strong>Situs Web</strong><small>Kunjungi situs perusahaan</small></span><i class="fas fa-arrow-up-right-from-square ml-auto" aria-hidden="true"></i></a>`
      : ''
  ].join('');

  modal.classList.remove('hidden');
  modal.setAttribute('aria-hidden', 'false');
  requestAnimationFrame(() => modal.querySelector('a')?.focus());
}

function closeFooterCooperation() {
  const modal = document.getElementById('footer-cooperation-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.setAttribute('aria-hidden', 'true');
}

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeFooterCooperation();
});

/* ================================================================
   MESIN INTI LIVE CHAT (UI BUILDER & LOGIC)
   ================================================================ */
