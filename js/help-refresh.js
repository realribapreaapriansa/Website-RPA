let globalHelpData = [];

async function openHelpCenter() {
   const modal = document.getElementById('help-modal');
   const content = document.getElementById('help-modal-content');
   const body = document.getElementById('help-body');
   const searchInput = document.getElementById('help-search');

   if (!modal || !body) return;

   // Reset pencarian saat dibuka
   if(searchInput) searchInput.value = '';

   modal.classList.remove('hidden');
   setTimeout(() => {
      modal.classList.remove('opacity-0');
      if (content) content.classList.remove('scale-95');
   }, 10);

   body.innerHTML = '<div class="col-span-1 md:col-span-3 text-center text-slate-500 py-12"><i class="fas fa-spinner fa-spin text-4xl mb-3 text-blue-500"></i><p class="font-semibold text-sm">Menyinkronkan data panduan...</p></div>';

   try {
      const res = await getCachedData('Bantuan');
      
      // Filter hanya yang berstatus aktif/publish
      globalHelpData = (res.data || []).filter(isRecordPublished);

      renderHelpItems(globalHelpData);

   } catch (error) {
      body.innerHTML = '<div class="col-span-1 md:col-span-3 text-center text-rose-500 py-12"><i class="fas fa-wifi text-4xl mb-3 text-rose-300"></i><p class="font-semibold text-sm">Koneksi terputus. Gagal memuat panduan.</p></div>';
   }
}

function renderHelpItems(data) {
   const body = document.getElementById('help-body');
   if (!body) return;

   if (data.length === 0) {
      body.innerHTML = '<div class="col-span-1 md:col-span-3 text-center text-slate-400 py-12"><i class="fas fa-box-open text-5xl mb-4 text-slate-300"></i><p class="font-semibold">Panduan tidak ditemukan.</p></div>';
      return;
   }

   let html = '';
   data.forEach((item) => {
      const imgUrl = safeImageUrl(item.Image_URL);
      const kategori = safeText(item.Kategori, 'Umum');
      const judul = safeText(item.Judul, 'Panduan');
      const konten = safeText(item.Konten, '');

      html += `
         <div class="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden flex flex-col group h-full">
            ${imgUrl ? `<div class="h-40 w-full overflow-hidden bg-slate-100 shrink-0 border-b border-slate-100"><img src="${escapeHtml(imgUrl)}" onerror="this.style.display='none'" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" alt=""></div>` : ''}
            <div class="p-5 flex-1 flex flex-col">
               <div class="inline-block px-3 py-1 bg-blue-50 text-blue-600 rounded-lg text-[10px] font-black tracking-wider uppercase mb-3 self-start border border-blue-100">${escapeHtml(kategori)}</div>
               <h3 class="font-extrabold text-slate-900 text-lg mb-3 leading-tight group-hover:text-blue-600 transition-colors">${escapeHtml(judul)}</h3>
               <div class="text-sm text-slate-600 leading-relaxed whitespace-pre-line flex-1">
                  ${escapeHtml(konten)}
               </div>
            </div>
         </div>
      `;
   });
   body.innerHTML = html;
}

// Fungsi Pencarian Real-time
function searchHelp(query) {
   if(!globalHelpData) return;
   const q = query.toLowerCase().trim();
   const filtered = globalHelpData.filter(item => 
      (item.Judul && item.Judul.toLowerCase().includes(q)) || 
      (item.Konten && item.Konten.toLowerCase().includes(q)) ||
      (item.Kategori && item.Kategori.toLowerCase().includes(q))
   );
   renderHelpItems(filtered);
}

function closeHelpCenter() {
   const modal = document.getElementById('help-modal');
   const content = document.getElementById('help-modal-content');
   if (!modal) return;

   modal.classList.add('opacity-0');
   if (content) content.classList.add('scale-95');
   setTimeout(() => {
      modal.classList.add('hidden');
   }, 300);
}

/* ================================================================
   PERBAIKAN SINKRONISASI MANUAL & DETEKSI KONEKSI (ANTI FALSE ERROR)
   ================================================================ */

// 1. Pemicu Refresh Manual (Anti-Bug)
async function refreshManual(btnEl) {
    const icons = document.querySelectorAll('.fa-sync-alt, .fa-sync, .fa-rotate');
    icons.forEach(i => i.classList.add('fa-spin'));
    showToast("Menarik data terbaru dari server...", "info");

    try {
        if (!navigator.onLine) throw new Error("NETWORK_OFFLINE");

        // Hapus cache agar permintaan berikutnya mengambil data terbaru dari Spreadsheet.
        memoryCache = {};
        pendingRequests = {};
        cacheTimestamps = {};

        await refreshCurrentData(false);
        showToast("Data berhasil diperbarui dari Spreadsheet!", "success");
    } catch (error) {
        if (!navigator.onLine || error.message === "NETWORK_OFFLINE") {
            showToast("Gagal memuat data. Silahkan cek internet Anda.", "error");
        } else {
            showToast(error.message || "Data gagal diperbarui dari Spreadsheet.", "error");
        }
    } finally {
        icons.forEach(i => i.classList.remove('fa-spin'));
    }
}

// 2. Pemroses Sinkronisasi Data dengan Proteksi Error Internal
async function refreshCurrentData(isSilent = false) {
    // Jika offline, langsung hentikan jika refresh manual
    if (!navigator.onLine) {
        if (!isSilent) throw new Error("NETWORK_OFFLINE");
        return;
    }

    const vAttendance = document.getElementById('view-attendance');
    const vAdmin = document.getElementById('view-admin');
    const vVisitor = document.getElementById('view-visitor');
    const vPublic = document.getElementById('view-public');

    const loadingTemplate = `
        <div class="w-full py-24 flex flex-col items-center justify-center text-slate-400 animate-pulse bg-white/90 rounded-3xl border border-slate-100 shadow-sm transition-all duration-300">
            <i class="fas fa-circle-notch fa-spin text-5xl text-blue-600 mb-4"></i>
            <p class="font-bold text-lg tracking-wide text-slate-600">Memuat Data Terbaru...</p>
        </div>
    `;

    // A. VIEW BUKU TAMU / SPLASH
    if (vAttendance && !vAttendance.classList.contains('hidden')) {
        invalidateCache('Web_Branding');
        invalidateCache('Visitor_Attendance');
        invalidateCache('Users');

        try {
            const brandingRes = await getCachedData('Web_Branding', true);
            if (brandingRes && brandingRes.data && typeof applyWebBranding === 'function') {
                applyWebBranding(brandingRes.data);
            }
        } catch (e) {
            console.warn("Abaikan error minor branding:", e);
        }
    } 

    // B. VIEW ADMIN
    else if (vAdmin && !vAdmin.classList.contains('hidden')) {
        if (!isSilent) {
            const welcome = document.getElementById('welcome-panel');
            const tbody = document.getElementById('admin-tbody');
            if (welcome && !welcome.classList.contains('hidden')) welcome.innerHTML = loadingTemplate;
            if (tbody) tbody.innerHTML = '<tr><td colspan="10" class="text-center py-16 animate-pulse"><i class="fas fa-circle-notch fa-spin text-4xl text-indigo-600 mb-3"></i><br><span class="font-bold text-slate-500">Memuat Data Terbaru...</span></td></tr>';
        }

        try {
            if (activeModule === 'admin-dash') {
                invalidateCache('Visitor_Attendance'); 
                invalidateCache('Users'); 
                invalidateCache('System_Logs');
                invalidateCache('Visitor_Consents');
                if (typeof renderAdminDashboardStats === 'function') await renderAdminDashboardStats();
            } else if (String(activeModule || '').startsWith('admin-section:')) {
                await openAdminSection(activeAdminSection);
            } else if (activeModule) {
                invalidateCache(activeModule);
                if (typeof loadAdminModule === 'function') await loadAdminModule(activeModule, true);
            }
        } catch (adminErr) {
            console.warn("Abaikan error minor admin module:", adminErr);
        }
    } 

    // C. VIEW VISITOR & NOTIFIKASI
    else if (vVisitor && !vVisitor.classList.contains('hidden')) {
        const activeBtn = document.querySelector('.v-btn.bg-blue-50, .v-btn.active');
        const tab = activeBtn ? (activeBtn.getAttribute('data-vtab') || 'dash') : 'dash';
        
        if (!isSilent) {
            const container = document.getElementById('visitor-content-container');
            if (container) container.innerHTML = loadingTemplate;
        }

        if (tab === 'dash') { 
            invalidateCache('Visitor_Attendance'); 
            invalidateCache('Users'); 
        } else if (tab === 'notif' || tab === 'message') { 
            invalidateCache('Notifications'); 
        } else if (tab === 'activity') { 
            invalidateCache('System_Logs'); 
        } else if (tab === 'download') {
            invalidateCache('System_Logs');
        } else if (tab === 'documents') {
            invalidateCache('Documents'); 
        } else if (tab === 'bookmark' || tab === 'favorite') { 
            invalidateCache('Bookmarks'); 
            invalidateCache('Portfolio'); 
            invalidateCache('Blog'); 
            invalidateCache('Gallery'); 
        }

        try {
            if (typeof switchVisitorTab === 'function') {
                await switchVisitorTab(tab, isSilent);
            }
        } catch (tabErr) {
            console.warn(`Abaikan error minor visitor tab [${tab}]:`, tabErr);
        }
    } 

    // D. VIEW PUBLIK
    else if (vPublic && !vPublic.classList.contains('hidden')) {
        const visibleSecEl = document.querySelector('#view-public .pub-sec:not(.hidden)');
        const activeBtn = document.querySelector('.nav-btn.active, .footer-nav-icon.active');
        let sec = visibleSecEl?.id?.replace(/^pub-sec-/, '') || activeBtn?.getAttribute('data-sec') || currentPublicSection || 'home';

        if (sec === 'profile') {
            const activeVisitorTab = document.querySelector('#pub-sec-profile .v-btn.bg-blue-50, #pub-sec-profile .v-btn.active');
            const vtab = activeVisitorTab?.getAttribute('data-vtab') || 'profile';
            if (vtab === 'dash') { invalidateCache('Visitor_Attendance'); invalidateCache('Users'); }
            else if (vtab === 'notif' || vtab === 'message') { invalidateCache('Notifications'); invalidateCache('Live_Chat'); }
            else if (vtab === 'activity' || vtab === 'download') { invalidateCache('System_Logs'); }
            else if (vtab === 'documents') { invalidateCache('Documents'); }
            else if (vtab === 'bookmark' || vtab === 'favorite') {
              invalidateCache('Bookmarks');
              invalidateCache('Portfolio');
              invalidateCache('Blog');
              invalidateCache('Gallery');
            }
            if (activeVisitorTab && typeof switchVisitorTab === 'function') {
                await switchVisitorTab(vtab, isSilent);
            } else if (typeof renderPublicProfile === 'function') {
                renderPublicProfile();
            }
            return;
        }
        
        const containerMap = {
            home: 'public-home-content',
            portfolio: 'public-portfolio-list',
            career: 'public-career-content',
            gallery: 'public-gallery-content',
            blog: 'public-blog-content',
            documents: 'public-documents-content',
            contact: 'public-chat-content',
            chat: 'public-chat-content'
        };

        const sheetMap = { 
            home: 'Home', 
            portfolio: 'Portfolio', 
            career: 'Career_Timeline', 
            gallery: 'Gallery', 
            blog: 'Blog', 
            documents: 'Documents', 
            contact: 'Contact',
            chat: 'Contact'
        };

        const targetId = containerMap[sec] || 'public-home-content';
        const containerEl = document.getElementById(targetId);

        if (!isSilent && containerEl) {
            containerEl.innerHTML = loadingTemplate;
        }

        if (sec === 'home') {
            invalidateCache('Home');
            invalidateCache('Visitor_Attendance');
            invalidateCache('Users');
        } else if (sec === 'portfolio') {
            invalidateCache('Portfolio');
            invalidateCache('Career_Timeline');
        } else if (sec === 'chat' || sec === 'contact') {
            invalidateCache('Contact');
            invalidateCache('Live_Chat');
        } else {
            invalidateCache(sheetMap[sec] || 'Home');
        }
        
        try {
            if (typeof renderPublicContent === 'function') {
                await renderPublicContent(true, sec);
            }
        } catch (pubErr) {
            console.warn(`Abaikan error minor public section [${sec}]:`, pubErr);
        }
    }
}

  /* ================================================================
   HELPER STATISTIK KOMUNITAS (PENGELOMPOKAN TANGGAL OTOMATIS)
   ================================================================ */
