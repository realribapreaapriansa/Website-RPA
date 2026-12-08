async function switchVisitorTab(tab, isSilent = false) {

  closeVisitorSidebar();
  if (tab !== 'message' && typeof chatSyncTimer !== 'undefined' && chatSyncTimer) {
    clearInterval(chatSyncTimer);
    chatSyncTimer = null;
  }

  document.querySelectorAll(
    '.v-btn'
  ).forEach(b => {

    b.classList.remove(
      'bg-blue-50',
      'text-blue-600',
      'font-bold'
    );

    if (
      b.getAttribute(
        'data-vtab'
      ) === tab
    ) {
      b.classList.add(
        'bg-blue-50',
        'text-blue-600',
        'font-bold'
      );
    }
  });

  const container =
    document.getElementById('public-visitor-content') ||
    document.getElementById('visitor-content-container');

  if (!container) return;

  const name =
    currentUser
      ? safeText(
          currentUser.FullName,
          'Visitor'
        )
      : 'Visitor';

  const email =
    currentUser
      ? safeText(
          currentUser.Email,
          '-'
        )
      : '-';

  const uid =
    currentUser
      ? safeText(
          currentUser.UserID,
          ''
        )
      : '';

  // Tampilkan tulisan loading HANYA saat klik manual (bukan refresh otomatis background)
  if (!isSilent) {
    container.innerHTML =
    '<div class="bg-white p-16 rounded-3xl border shadow-sm flex flex-col items-center justify-center text-slate-400 animate-pulse min-h-[400px]"><i class="fas fa-spinner fa-spin text-6xl text-blue-600 mb-6"></i><p class="font-black text-2xl tracking-wide text-slate-600">Memuat Data Terbaru...</p></div>';
  }

  try {

   if (tab === 'dash') {
      const [att, usersRes] = await Promise.all([
        getCachedData('Visitor_Attendance'),
        getCachedData('Users')
      ]);

      const dataTamu = [...(att.data || [])].reverse();
      const dataUsers = [...(usersRes.data || [])].filter(isVisitorAccountRecord).reverse();

      // Gunakan Helper baru untuk mencetak Accordion Tanggal
      const htmlTamu = buildAccordionList(dataTamu, 'tamu');
      const htmlReg = buildAccordionList(dataUsers, 'akun');

      container.innerHTML =
        `<div class="space-y-6 animate-fade-in">
          <div class="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl sm:rounded-3xl p-5 sm:p-6 md:p-8 text-white shadow-lg relative overflow-hidden">
            <div class="absolute -top-24 -right-24 w-48 h-48 bg-white/10 rounded-full blur-2xl"></div>
            <h2 class="text-xl sm:text-2xl font-black mb-2 relative z-10">Halo, ${escapeHtml(name)}!</h2>
            <p class="text-blue-100 text-xs sm:text-sm max-w-md relative z-10">Selamat datang di Dashboard Komunitas.</p>
          </div>
          <div class="grid grid-cols-2 gap-3 sm:gap-4">
            <div class="bg-white rounded-2xl p-3.5 sm:p-5 border shadow-sm flex items-center gap-2.5 sm:gap-4 min-w-0"><div class="h-10 w-10 sm:h-12 sm:w-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-lg sm:text-xl shrink-0"><i class="fas fa-book"></i></div><div class="min-w-0"><p class="text-[10px] sm:text-xs font-bold text-slate-500 uppercase truncate">Buku Tamu</p><h4 class="text-xl sm:text-2xl font-black">${dataTamu.length}</h4></div></div>
            <div class="bg-white rounded-2xl p-3.5 sm:p-5 border shadow-sm flex items-center gap-2.5 sm:gap-4 min-w-0"><div class="h-10 w-10 sm:h-12 sm:w-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-lg sm:text-xl shrink-0"><i class="fas fa-users"></i></div><div class="min-w-0"><p class="text-[10px] sm:text-xs font-bold text-slate-500 uppercase truncate">Akun Terdaftar</p><h4 class="text-xl sm:text-2xl font-black">${dataUsers.length}</h4></div></div>
          </div>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div class="bg-white rounded-2xl border shadow-sm overflow-hidden flex flex-col h-[450px]"><div class="p-4 border-b bg-slate-50 shrink-0"><h3 class="font-extrabold flex items-center gap-2"><i class="fas fa-history text-emerald-500"></i> Riwayat Tamu</h3></div><div class="overflow-y-auto flex-1">${htmlTamu}</div></div>
            <div class="bg-white rounded-2xl border shadow-sm overflow-hidden flex flex-col h-[450px]"><div class="p-4 border-b bg-slate-50 shrink-0"><h3 class="font-extrabold flex items-center gap-2"><i class="fas fa-user-plus text-blue-500"></i> Registrasi Akun</h3></div><div class="overflow-y-auto flex-1">${htmlReg}</div></div>
          </div>
        </div>`;

    } else if (tab === 'profile') {

      container.innerHTML =
        `<div class="bg-white p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border shadow-sm space-y-5 animate-fade-in">
          <h2 class="font-extrabold text-xl text-slate-900">
            Profil Saya
          </h2>

          <div class="grid sm:grid-cols-2 gap-4">

            <div>
              <label class="font-bold text-xs text-slate-400 block mb-1">
                NAMA LENGKAP
              </label>

              <div class="p-3 bg-slate-50 rounded-xl font-bold text-slate-800">
                ${escapeHtml(name)}
              </div>
            </div>

            <div>
              <label class="font-bold text-xs text-slate-400 block mb-1">
                EMAIL
              </label>

              <div class="p-3 bg-slate-50 rounded-xl font-bold text-slate-800 break-all">
                ${escapeHtml(email)}
              </div>
            </div>

            <div>
              <label class="font-bold text-xs text-slate-400 block mb-1">
                ROLE
              </label>

              <div class="p-3 bg-slate-50 rounded-xl font-bold text-slate-800">
                ${escapeHtml(
                  safeText(
                    currentUser?.Role,
                    'Visitor'
                  )
                )}
              </div>
            </div>

            <div>
              <label class="font-bold text-xs text-slate-400 block mb-1">
                STATUS
              </label>

              <div class="p-3 bg-emerald-50 rounded-xl font-bold text-emerald-700">
                Terverifikasi
              </div>
            </div>

          </div>
        </div>`;

    } else if (tab === 'edit') {

      container.innerHTML =
        `<div class="bg-white p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border shadow-sm space-y-5 animate-fade-in">

          <h2 class="font-extrabold text-xl text-slate-900">
            Edit Profil Akun
          </h2>

          <div class="space-y-4">

            <div>
              <label class="font-bold text-xs text-slate-600 block mb-1">
                NAMA LENGKAP
              </label>

              <input
                id="visitor-edit-name"
                type="text"
                value="${escapeHtml(name)}"
                class="w-full p-3 bg-slate-50 border rounded-xl outline-none focus:border-blue-600"
              >
            </div>

            <div>
              <label class="font-bold text-xs text-slate-600 block mb-1">
                EMAIL
              </label>

              <input
                type="email"
                value="${escapeHtml(email)}"
                disabled
                class="w-full p-3 bg-slate-100 border rounded-xl text-slate-400"
              >
            </div>

            <button
              onclick="saveVisitorProfile()"
              class="bg-blue-600 text-white px-6 py-3 rounded-xl font-bold text-xs shadow-md"
            >
              Simpan Perubahan
            </button>

          </div>
        </div>`;

    } else if (tab === 'activity') {

      const res =
        await getCachedData(
          'System_Logs'
        );

      const rows =
        (res.data || [])
        .filter(
          x =>
            !uid ||
            String(
              x.User || ''
            ) === String(uid) ||
            String(
              x.User || ''
            ).toLowerCase() ===
            String(email).toLowerCase()
        )
        .slice(-30)
        .reverse();

      container.innerHTML =
        `<div class="bg-white p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border shadow-sm animate-fade-in">

          <h2 class="font-extrabold text-xl text-slate-900 mb-5">
            Riwayat Aktivitas
          </h2>

          ${
            rows.length
              ? `<div class="space-y-3">

                  ${
                    rows.map(
                      x =>
                        `<div class="p-4 bg-slate-50 rounded-2xl">

                          <div class="text-xs text-blue-600 font-bold">
                            ${escapeHtml(
                              x.Timestamp || ''
                            )}
                          </div>

                          <div class="font-bold text-sm mt-1">
                            ${escapeHtml(
                              x.Action ||
                              'Aktivitas'
                            )}
                          </div>

                          <div class="text-xs text-slate-500 mt-1">
                            ${escapeHtml(
                              x.Description ||
                              ''
                            )}
                          </div>

                        </div>`
                    ).join('')
                  }

                </div>`
              : '<div class="empty-state">Belum ada aktivitas yang tercatat.</div>'
          }

        </div>`;

    } else if (tab === 'download') {

      const res = await getCachedData('System_Logs', true);
      const uid = String(currentUser?.UserID || '');
      const email = String(currentUser?.Email || '').toLowerCase();
      const rows = (res.data || []).filter(x => {
        const action = String(x.Action || '').toUpperCase();
        const actor = String(x.User || '');
        const belongsToVisitor = currentUser && (
          (uid && actor === uid) ||
          (email && actor.toLowerCase() === email)
        );
        return belongsToVisitor && action === 'CONTENT_DOWNLOAD';
      }).reverse();

      const historyCards = rows.map(x =>
        '<article class="p-4 bg-slate-50 rounded-2xl border border-slate-100">' +
          '<div class="text-xs text-blue-600 font-bold">' + escapeHtml(x.Timestamp || '') + '</div>' +
          '<div class="font-bold mt-1">' + escapeHtml(x.Description || 'Konten diunduh') + '</div>' +
        '</article>'
      ).join('');

      container.innerHTML =
        '<div class="bg-white p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border shadow-sm animate-fade-in">' +
          '<h2 class="font-extrabold text-xl text-slate-900 mb-5">Riwayat Download</h2>' +
          (rows.length ? '<div class="space-y-3">' + historyCards + '</div>' : '<div class="empty-state">Belum ada download yang tercatat.</div>') +
        '</div>';
    } else if (tab === 'bookmark') {

      const [
        book,
        port,
        blog,
        gallery
      ] = await Promise.all([
        getCachedData('Bookmarks'),
        getCachedData('Portfolio'),
        getCachedData('Blog'),
        getCachedData('Gallery')
      ]);

      const rows =
        (book.data || [])
        .filter(
          x =>
            !uid ||
            String(
              x.UserID || ''
            ) === String(uid)
        );

      const maps = {};

      [
        ...(port.data || []),
        ...(blog.data || []),
        ...(gallery.data || [])
      ].forEach(x => {

        const id =
          x.ProjectID ||
          x.BlogID ||
          x.GalleryID ||
          x.ID ||
          x.id;

        if (id) {
          maps[String(id)] = x;
        }
      });

      container.innerHTML =
        `<div class="bg-white p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border shadow-sm animate-fade-in">

          <h2 class="font-extrabold text-xl text-slate-900 mb-5">
            Bookmark Saya
          </h2>

          ${
            rows.length
              ? `<div class="space-y-3">

                  ${
                    rows.map(
                      x =>
                        `<div class="p-4 bg-slate-50 rounded-2xl">

                          <div class="font-bold">
                            ${escapeHtml(
                              maps[
                                String(
                                  x.ContentID
                                )
                              ]?.Title ||
                              x.ContentID ||
                              'Konten'
                            )}
                          </div>

                          <div class="text-xs text-slate-500 mt-1">
                            ${escapeHtml(
                              x.ContentType ||
                              'Konten'
                            )}
                            •
                            ${escapeHtml(
                              x.Date ||
                              ''
                            )}
                          </div>

                        </div>`
                    ).join('')
                  }

                </div>`
              : '<div class="empty-state">Belum ada bookmark.</div>'
          }

        </div>`;

    } else if (tab === 'favorite') {

      const res =
        await getCachedData(
          'Bookmarks'
        );

      const rows =
        (res.data || [])
        .filter(
          x =>
            (!uid ||
              String(
                x.UserID || ''
              ) === String(uid)) &&
            String(
              x.Status || ''
            ).toLowerCase() ===
              'favorite'
        );

      container.innerHTML =
        `<div class="bg-white p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border shadow-sm animate-fade-in">

          <h2 class="font-extrabold text-xl text-slate-900 mb-5">
            Favorite
          </h2>

          ${
            rows.length
              ? rows.map(
                  x =>
                    `<div class="p-4 bg-rose-50 rounded-2xl mb-3">

                      <div class="font-bold">
                        ${escapeHtml(
                          x.ContentID ||
                          'Konten'
                        )}
                      </div>

                      <div class="text-xs text-slate-500">
                        ${escapeHtml(
                          x.ContentType ||
                          'Konten'
                        )}
                      </div>

                    </div>`
                ).join('')
              : '<div class="empty-state">Belum ada favorite.</div>'
          }

        </div>`;

} else if (tab === 'message') {
      container.innerHTML =
        `<div class="bg-white p-4 md:p-8 rounded-3xl border shadow-sm animate-fade-in w-full">
          <h2 class="font-extrabold text-xl text-slate-900 mb-5">Pesan Inbox (Live Chat)</h2>
          <div class="relative w-full max-w-5xl mx-auto">
             ${buildChatUI('visitor')}
          </div>
        </div>`;
      
      activeChatRoom = GLOBAL_CHAT_ROOM;
      switchChatRoom(activeChatRoom);
      await renderMemberChatRooms();
      if (typeof chatSyncTimer !== 'undefined' && chatSyncTimer) clearInterval(chatSyncTimer);
      chatSyncTimer = setInterval(syncChatMessages, 5000);

    } else if (tab === 'notif') {

      const res =
        await getCachedData(
          'Notifications'
        );

      const rows =
        (res.data || [])
        .filter(isRecordPublished)
        .slice(-30)
        .reverse();

      container.innerHTML =
        `<div class="bg-white p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border shadow-sm animate-fade-in">

          <h2 class="font-extrabold text-xl text-slate-900 mb-5">
            Notifikasi
          </h2>

          ${
            rows.length
              ? rows.map(
                  x =>
                    `<div class="p-4 bg-slate-50 rounded-2xl mb-3">

                      <div class="font-bold">
                        ${escapeHtml(
                          x.Title ||
                          'Notifikasi'
                        )}
                      </div>

                      <div class="text-xs text-slate-500 mt-1">
                        ${escapeHtml(
                          x.Message ||
                          ''
                        )}
                      </div>

                      <div class="text-[10px] text-slate-400 mt-2">
                        ${escapeHtml(
                          x.Date ||
                          ''
                        )}
                      </div>

                    </div>`
                ).join('')
              : '<div class="empty-state">Belum ada notifikasi.</div>'
          }

        </div>`;

    } else if (tab === 'documents') {

      const res =
        await getCachedData(
          'Documents'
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

      container.innerHTML =
        `<div class="space-y-5 animate-fade-in">

          <div class="protected-card">

            <div class="flex items-start gap-4">

              <div class="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center">
                <i class="fas fa-shield-halved"></i>
              </div>

              <div>

                <h2 class="text-xl font-black">
                  CV & Lamaran Kerja
                </h2>

                <p class="text-sm text-blue-100 mt-2">
                  Akses khusus Visitor.
                  Konfirmasi verifikasi wajah diperlukan sebelum dokumen dibuka.
                </p>

                <button
                  onclick="requestProtectedDocuments()"
                  class="mt-5 bg-white text-slate-900 px-5 py-3 rounded-xl text-xs font-black"
                >
                  Verifikasi & Buka
                </button>

              </div>

            </div>

          </div>

          <div class="text-xs text-slate-500">
            ${rows.length} dokumen terdeteksi.
          </div>

        </div>`;

    } else if (tab === 'settings') {

      container.innerHTML =
        `<div class="bg-white p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border shadow-sm animate-fade-in">

          <h2 class="font-extrabold text-xl text-slate-900">
            Pengaturan Akun
          </h2>

          <p class="text-sm text-slate-500 mt-2">
            Pengaturan akun dikelola berdasarkan data pengguna yang tersimpan di Spreadsheet.
          </p>

          <div class="mt-6 p-4 bg-slate-50 rounded-2xl text-sm">
            <b>Email:</b>
            ${escapeHtml(email)}
            <br>
            <b>Role:</b>
            ${escapeHtml(
              safeText(
                currentUser?.Role,
                'Visitor'
              )
            )}
          </div>

        </div>`;

    } else if (tab === 'security') {

      container.innerHTML =
        `<div class="bg-white p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border shadow-sm animate-fade-in">

          <h2 class="font-extrabold text-xl text-slate-900">
            Keamanan Akun
          </h2>

          <div class="mt-5 grid sm:grid-cols-2 gap-4">

            <div class="p-5 bg-emerald-50 rounded-2xl border border-emerald-100">

              <div class="font-black text-emerald-700">
                Terverifikasi
              </div>

              <p class="text-xs text-slate-500 mt-1">
                Akun berhasil melewati autentikasi.
              </p>

            </div>

            <div class="p-5 bg-blue-50 rounded-2xl border border-blue-100">

              <div class="font-black text-blue-700">
                OTP Email
              </div>

              <p class="text-xs text-slate-500 mt-1">
                OTP diverifikasi di server.
              </p>

            </div>

          </div>

        </div>`;

    } else if (tab === 'password') {

      container.innerHTML =
        `<div class="bg-white p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border shadow-sm animate-fade-in">

          <h2 class="font-extrabold text-xl text-slate-900">
            Ganti Password
          </h2>

          <p class="text-sm text-slate-500 mt-2">
            Penggantian password dilakukan melalui pengelolaan Users.
          </p>

        </div>`;
    }

  } catch(err) {

    container.innerHTML =
      '<div class="bg-white p-4 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border shadow-sm text-sm text-rose-600">Gagal memuat data visitor.</div>';
  }
} // <--- TAMBAHKAN SATU KURUNG TUTUP INI DI SINI

/* ================================================================
   SAVE VISITOR PROFILE
   ================================================================ */
async function saveVisitorProfile() {

  if (!currentUser?.UserID) {
    return showToast(
      'Sesi pengguna tidak ditemukan.',
      'error'
    );
  }

  const name =
    document
      .getElementById(
        'visitor-edit-name'
      )
      ?.value.trim();

  if (!name) {
    return showToast(
      'Nama lengkap wajib diisi.',
      'warning'
    );
  }

  toggleLoader(true);

  try {

    const r =
      await apiCall(
        'POST',
        {
          action: 'update',
          sheet: 'Users',
          user: currentUser.UserID,
          data: {
            id: currentUser.UserID,
            FullName: name
          }
        }
      );

    if (
      r.status === 'success'
    ) {

      currentUser.FullName =
        name;

      invalidateCache(
        'Users'
      );

      showToast(
        'Profil berhasil diperbarui.',
        'success'
      );

      const publicProfileSection = document.getElementById('pub-sec-profile');
      if (publicProfileSection && !publicProfileSection.classList.contains('hidden')) {
        if (document.getElementById('public-visitor-content')) switchVisitorTab('profile');
        else renderPublicProfile();
      } else {
        switchVisitorTab('profile');
      }

    } else {

      showToast(
        r.message ||
        'Gagal memperbarui profil.',
        'error'
      );
    }

  } catch (error) {
    showToast(error.message || 'Gagal memperbarui profil.', 'error');
  } finally {

    toggleLoader(false);
  }
}

function closeVisitorSidebar() {
  const sidebar = document.getElementById('vis-sidebar');
  if (sidebar && window.matchMedia('(max-width: 767px)').matches) {
    sidebar.classList.add('hidden');
  }
}

/* ================================================================
   ADMIN MODAL INPUT (UI MODERN DENGAN DETEKSI MULTIMEDIA CERDAS)
   ================================================================ */
