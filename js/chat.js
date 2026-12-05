const GLOBAL_CHAT_ROOM = 'Global';
const CHAT_PROFILE_STORAGE_PREFIX = 'zexraps_chat_profile:';
const CHAT_PROFILE_AVATARS = ['🙂', '😀', '😎', '😊', '😍', '🌻', '🐱', '🦊', '🚀', '🌸'];
let activeChatRoom = GLOBAL_CHAT_ROOM;
let chatSyncTimer = null;
let memberChatContacts = [];
let adminChatContacts = [];
let chatSyncErrorShown = false;
let chatContactWarningShown = false;

function getChatIdentity() {
    if (currentUser) return currentUser;
    if (currentGuest?.FullName && currentGuest?.Email) return currentGuest;
    return null;
}

function getActiveChatLayout() {
    const layouts = Array.from(document.querySelectorAll('.chat-layout'));
    return layouts.find(layout => layout.getClientRects().length > 0) || layouts[layouts.length - 1] || null;
}

function getChatElement(id) {
    return getActiveChatLayout()?.querySelector(`#${id}`) || null;
}

function getChatEmail(identity) {
    return String(identity?.Email || identity?.email || '').trim().toLowerCase();
}

function getAdminChatRoom(identityOrEmail) {
    const email = typeof identityOrEmail === 'object'
        ? getChatEmail(identityOrEmail)
        : String(identityOrEmail || '').trim().toLowerCase();
    return email ? `private:admin:${encodeURIComponent(email)}` : '';
}

function getMemberChatRoom(identity, contact) {
    const emails = [getChatEmail(identity), getChatEmail(contact)].sort();
    if (!emails[0] || !emails[1] || emails[0] === emails[1]) return '';
    return `private:member:${encodeURIComponent(emails[0])}:${encodeURIComponent(emails[1])}`;
}

function getChatRecordEmail(record) {
    return getChatEmail({
        Email: record?.Email || record?.email || record?.Email_Address || record?.Visitor_Email
    });
}

function getChatProfile(identity) {
    if (!identity) return {};
    try {
        return JSON.parse(localStorage.getItem(`${CHAT_PROFILE_STORAGE_PREFIX}${getChatEmail(identity)}`) || '{}') || {};
    } catch (error) {
        console.warn('Profil chat lokal tidak dapat dibaca.', error);
        return {};
    }
}

function getChatDisplayName(identity) {
    return safeText(getChatProfile(identity).name || identity?.FullName, 'Visitor');
}

function getChatAvatar(identity) {
    const avatar = getChatProfile(identity).avatar || identity?.Chat_Avatar || '';
    return CHAT_PROFILE_AVATARS.includes(avatar) ? avatar : '';
}

async function loadChatContacts() {
    const [attendanceResult, usersResult] = await Promise.allSettled([
        getCachedData('Visitor_Attendance'),
        getCachedData('Users')
    ]);
    if (attendanceResult.status === 'rejected' && usersResult.status === 'rejected') {
        throw new Error('Daftar kontak chat tidak dapat dimuat.');
    }
    if ((attendanceResult.status === 'rejected' || usersResult.status === 'rejected') && !chatContactWarningShown) {
        console.error('Salah satu sumber daftar kontak chat gagal dimuat.', {
            attendance: attendanceResult.status,
            users: usersResult.status
        });
        showToast('Sebagian daftar kontak chat tidak dapat dimuat.', 'warning');
        chatContactWarningShown = true;
    } else if (attendanceResult.status === 'fulfilled' && usersResult.status === 'fulfilled') {
        chatContactWarningShown = false;
    }

    const records = [
        ...(attendanceResult.status === 'fulfilled' ? attendanceResult.value.data || [] : []),
        ...(usersResult.status === 'fulfilled' ? usersResult.value.data || [] : [])
    ];
    const contactsByEmail = new Map();
    records.filter(record => record && typeof record === 'object').forEach(record => {
        if (String(record.Role || '').toLowerCase() === 'superadmin') return;
        const email = getChatRecordEmail(record);
        if (!email) return;
        const existing = contactsByEmail.get(email);
        contactsByEmail.set(email, {
            email,
            name: safeText(record.Chat_Name || record.FullName || record.Nama || record.Username || record.Name || existing?.name, 'Visitor'),
            avatar: record.Chat_Avatar || record.Profile_Emoji || existing?.avatar || '',
            userId: String(record.UserID || record.Visitor_ID || record.Attendance_ID || existing?.userId || email)
        });
    });
    memberChatContacts = Array.from(contactsByEmail.values());
    adminChatContacts = memberChatContacts.slice();
    return memberChatContacts;
}

function buildChatUI(roleContext) {
    const identity = getChatIdentity();
    const adminRooms = roleContext === 'admin'
        ? `<p class="px-4 py-3 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100">Kontak Visitor</p><div id="admin-visitor-rooms" class="flex flex-col"></div>`
        : '';
    const memberRooms = roleContext !== 'admin' ? `
        <button onclick="switchChatRoom(this.dataset.chatRoom)" data-chat-room="${GLOBAL_CHAT_ROOM}" class="w-full p-3 md:p-4 flex items-center gap-3 hover:bg-slate-50 border-b border-slate-100 transition-colors text-left chat-room-btn active bg-emerald-50">
            <div class="w-10 h-10 md:w-12 md:h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 text-lg md:text-xl"><i class="fas fa-globe"></i></div>
            <div class="hidden md:block overflow-hidden"><h4 class="font-bold text-sm text-slate-800 truncate">Global Publik</h4><p class="text-[10px] text-slate-500 truncate">Grup semua orang</p></div>
        </button>
        <button onclick="switchChatRoom(this.dataset.chatRoom)" data-chat-room="${escapeHtml(getAdminChatRoom(identity))}" class="w-full p-3 md:p-4 flex items-center gap-3 hover:bg-slate-50 border-b border-slate-100 transition-colors text-left chat-room-btn">
            <div class="w-10 h-10 md:w-12 md:h-12 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0 text-lg md:text-xl"><i class="fas fa-user-shield"></i></div>
            <div class="hidden md:block overflow-hidden"><h4 class="font-bold text-sm text-slate-800 truncate">Chat Pribadi Admin</h4><p class="text-[10px] text-slate-500 truncate">Percakapan khusus dengan admin</p></div>
        </button>
        <p class="px-4 py-3 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100">Kontak Anggota</p>
        <div id="chat-member-rooms" class="flex flex-col"><p class="p-4 text-center text-xs text-slate-400">Memuat kontak...</p></div>
    ` : '';

    return `
    <div class="chat-layout w-full bg-slate-100 rounded-2xl sm:rounded-3xl shadow-sm flex overflow-hidden border border-slate-200 animate-fade-in">
      <div class="chat-sidebar w-[70px] md:w-1/3 bg-white border-r border-slate-200 flex flex-col h-full shrink-0 z-10">
        <div class="h-14 sm:h-16 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 px-3 font-black text-slate-700 shrink-0">
          <span>Ruang Chat</span>
          <button type="button" onclick="openChatProfileEditor()" class="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[10px] font-bold text-slate-600 hover:bg-slate-100" title="Kelola profil chat"><i class="fas fa-user-pen mr-1"></i>Profil</button>
        </div>
        <div class="overflow-y-auto flex-1 custom-scrollbar" id="chat-room-list">
          ${roleContext === 'admin' ? `
            <button onclick="switchChatRoom(this.dataset.chatRoom)" data-chat-room="${GLOBAL_CHAT_ROOM}" class="w-full p-3 md:p-4 flex items-center gap-3 hover:bg-slate-50 border-b border-slate-100 transition-colors text-left chat-room-btn">
              <div class="w-10 h-10 md:w-12 md:h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 text-lg md:text-xl"><i class="fas fa-globe"></i></div>
              <div class="hidden md:block overflow-hidden"><h4 class="font-bold text-sm text-slate-800 truncate">Global Publik</h4><p class="text-[10px] text-slate-500 truncate">Grup semua orang</p></div>
            </button>
            ${adminRooms}
          ` : memberRooms}
        </div>
      </div>
      <div class="chat-conversation flex-1 min-w-0 bg-slate-100 flex flex-col relative h-full">
        <div class="h-14 sm:h-16 bg-slate-50 border-b border-slate-200 flex items-center justify-between px-3 sm:px-4 shrink-0 shadow-sm z-10">
          <div class="flex items-center gap-3">
            <button type="button" onclick="showChatRooms()" class="chat-room-back w-10 h-10 rounded-xl bg-white border border-slate-200 text-slate-600 items-center justify-center" aria-label="Kembali ke daftar chat" title="Daftar chat"><i class="fas fa-arrow-left"></i></button>
            <div class="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center" id="chat-header-bg"><i class="fas fa-globe" id="chat-header-icon"></i></div>
            <div><h4 class="font-bold text-slate-800 text-sm" id="chat-header-title">Global Publik</h4><p class="text-[10px] text-emerald-600 font-bold" id="chat-header-status">Grup publik</p></div>
          </div>
        </div>
        <div class="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar z-10 flex flex-col" id="chat-messages-container"></div>
        <div class="bg-slate-50 p-2.5 sm:p-3 border-t border-slate-200 flex items-end gap-2 shrink-0 z-10">
          <div class="relative">
            <button type="button" onclick="toggleChatEmojiPicker()" class="w-11 h-11 rounded-xl bg-white border border-slate-300 text-xl hover:bg-slate-100" aria-label="Pilih emoji" title="Pilih emoji">😀</button>
            <div id="chat-emoji-picker" class="hidden absolute bottom-14 left-0 z-30 grid grid-cols-6 gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl" role="group" aria-label="Pilihan emoji">
              ${['😀', '😁', '😂', '😊', '😍', '🥰', '😎', '😭', '👍', '🙏', '❤️', '🎉', '🔥', '✨', '🤝', '👋', '💯', '🙌'].map(emoji => `<button type="button" onclick="insertChatEmoji(this.dataset.emoji)" data-emoji="${emoji}" class="rounded-lg p-1 text-xl hover:bg-slate-100" aria-label="Emoji ${emoji}">${emoji}</button>`).join('')}
            </div>
          </div>
          <textarea id="chat-input-msg" rows="1" onkeydown="handleChatInputKeydown(event)" placeholder="Tulis pesan..." class="flex-1 min-w-0 resize-none rounded-xl sm:rounded-2xl bg-white border border-slate-300 py-3 px-3 sm:px-4 text-sm outline-none focus:border-emerald-500 max-h-24 custom-scrollbar shadow-inner"></textarea>
          <button onclick="sendChatMessage()" class="w-11 h-11 sm:w-12 sm:h-12 rounded-xl sm:rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 hover:bg-emerald-600 transition-colors shadow-md" aria-label="Kirim pesan" title="Kirim"><i class="fas fa-paper-plane"></i></button>
        </div>
      </div>
      <div id="chat-profile-modal" class="fixed inset-0 z-[100] hidden items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="chat-profile-title">
        <form onsubmit="saveChatProfile(event)" class="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
          <h3 id="chat-profile-title" class="text-lg font-black text-slate-900">Kelola Profil Chat</h3>
          <p class="mt-1 text-xs text-slate-500">Nama dan avatar chat ini disimpan di browser ini.</p>
          <label class="mt-5 block text-xs font-bold text-slate-700">Nama tampilan<input id="chat-profile-name" maxlength="60" required class="mt-2 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-emerald-500"></label>
          <label class="mt-4 block text-xs font-bold text-slate-700">Avatar<select id="chat-profile-avatar" class="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 text-lg">${CHAT_PROFILE_AVATARS.map(avatar => `<option value="${avatar}">${avatar}</option>`).join('')}</select></label>
          <div class="mt-6 flex justify-end gap-2"><button type="button" onclick="closeChatProfileEditor()" class="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600">Batal</button><button type="submit" class="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white">Simpan Profil</button></div>
        </form>
      </div>
    </div>`;
}

function openChatProfileEditor() {
    const identity = getChatIdentity();
    const modal = getChatElement('chat-profile-modal');
    if (!identity || !modal) return;
    const profile = getChatProfile(identity);
    const nameInput = getChatElement('chat-profile-name');
    const avatarInput = getChatElement('chat-profile-avatar');
    if (nameInput) nameInput.value = profile.name || identity.FullName || '';
    if (avatarInput) avatarInput.value = getChatAvatar(identity) || CHAT_PROFILE_AVATARS[0];
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeChatProfileEditor() {
    const modal = getChatElement('chat-profile-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

function saveChatProfile(event) {
    event?.preventDefault();
    const identity = getChatIdentity();
    const name = getChatElement('chat-profile-name')?.value.trim();
    const avatar = getChatElement('chat-profile-avatar')?.value;
    if (!identity || !name) return showToast('Nama tampilan chat wajib diisi.', 'warning');
    if (name.length > 60 || !CHAT_PROFILE_AVATARS.includes(avatar)) {
        return showToast('Nama atau avatar chat tidak valid.', 'warning');
    }
    try {
        localStorage.setItem(`${CHAT_PROFILE_STORAGE_PREFIX}${getChatEmail(identity)}`, JSON.stringify({ name, avatar }));
    } catch (error) {
        console.error('Profil chat tidak dapat disimpan:', error);
        return showToast('Profil chat tidak dapat disimpan di browser ini.', 'error');
    }
    closeChatProfileEditor();
    showToast('Profil chat berhasil diperbarui.', 'success');
    syncChatMessages();
}

function toggleChatEmojiPicker() {
    getChatElement('chat-emoji-picker')?.classList.toggle('hidden');
}

function insertChatEmoji(emoji) {
    const input = getChatElement('chat-input-msg');
    if (!input || !emoji) return;
    input.setRangeText(emoji, input.selectionStart, input.selectionEnd, 'end');
    input.focus();
    getChatElement('chat-emoji-picker')?.classList.add('hidden');
}

function handleChatInputKeydown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        sendChatMessage();
    }
}

  function showChatRooms() {
    getActiveChatLayout()?.classList.add('show-chat-rooms');
  }

function switchChatRoom(room) {
    const identity = getChatIdentity();
    if (!identity) return;
    let contact = null;
    if (room !== GLOBAL_CHAT_ROOM) {
        if (identity.Role === 'SuperAdmin') {
            contact = adminChatContacts.find(item => getAdminChatRoom(item.email) === room);
        } else if (room !== getAdminChatRoom(identity)) {
            contact = memberChatContacts.find(item => getMemberChatRoom(identity, item) === room);
        }
        if (room !== getAdminChatRoom(identity) && !contact) {
            showToast('Kontak chat tidak tersedia.', 'warning');
            return;
        }
    }

    activeChatRoom = room;
    const layout = getActiveChatLayout();
    layout?.classList.remove('show-chat-rooms');
    layout?.querySelectorAll('.chat-room-btn').forEach(btn => {
        const isCurrent = btn.dataset.chatRoom === room;
        btn.classList.toggle('bg-emerald-50', isCurrent);
        btn.classList.toggle('active', isCurrent);
    });

    const title = getChatElement('chat-header-title');
    const icon = getChatElement('chat-header-icon');
    const bg = getChatElement('chat-header-bg');

    if (room === GLOBAL_CHAT_ROOM) {
        if (title) title.innerText = 'Global Publik';
        if (icon) icon.className = 'fas fa-globe';
        if (bg) bg.className = 'w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center';
    } else if (room === getAdminChatRoom(identity) || (identity.Role === 'SuperAdmin' && contact)) {
        if (title) title.innerText = identity.Role === 'SuperAdmin' ? contact.name : 'Chat Pribadi Admin';
        if(icon) icon.className = 'fas fa-user-shield';
        if(bg) bg.className = 'w-10 h-10 rounded-full bg-blue-500 text-white flex items-center justify-center';
    } else {
        if(title) title.innerText = contact ? contact.name : 'Percakapan Anggota';
        if(icon) icon.className = 'fas fa-user';
        if(bg) bg.className = 'w-10 h-10 rounded-full bg-slate-700 text-white flex items-center justify-center';
    }
    const status = getChatElement('chat-header-status');
    if (status) status.innerText = room === GLOBAL_CHAT_ROOM ? 'Grup publik' : 'Percakapan pribadi';

    const container = getChatElement('chat-messages-container');
    if (container) container.innerHTML = '<div class="text-center text-slate-500 text-xs my-auto"><i class="fas fa-spinner fa-spin text-2xl mb-2"></i><br>Membuka ruangan...</div>';
    syncChatMessages();
}

async function renderMemberChatRooms() {
    const container = getChatElement('chat-member-rooms');
    if (!container) return;
    try {
        const identity = getChatIdentity();
        await loadChatContacts();
        const contacts = memberChatContacts.filter(contact => contact.email !== getChatEmail(identity));
        if (!contacts.length) {
            container.innerHTML = '<p class="p-4 text-center text-xs text-slate-400">Belum ada anggota lain yang bisa dihubungi.</p>';
            return;
        }
        container.innerHTML = contacts.map(contact => {
            const room = getMemberChatRoom(identity, contact);
            const avatar = CHAT_PROFILE_AVATARS.includes(contact.avatar) ? contact.avatar : contact.name.charAt(0).toUpperCase();
            return `<button type="button" onclick="switchChatRoom(this.dataset.chatRoom)" data-chat-room="${escapeHtml(room)}" class="w-full p-3 md:p-4 flex items-center gap-3 hover:bg-slate-50 border-b border-slate-100 transition-colors text-left chat-room-btn">
                <div class="w-10 h-10 md:w-12 md:h-12 rounded-full bg-violet-100 text-violet-700 flex items-center justify-center shrink-0 text-lg md:text-xl font-black">${escapeHtml(avatar)}</div>
                <div class="hidden md:block overflow-hidden"><h4 class="font-bold text-sm text-slate-800 truncate">${escapeHtml(contact.name)}</h4><p class="text-[10px] text-slate-500 truncate">Anggota</p></div>
            </button>`;
        }).join('');
    } catch (error) {
        console.error('Gagal memuat kontak anggota:', error);
        container.innerHTML = '<p class="p-4 text-center text-xs text-rose-500">Kontak anggota gagal dimuat. Coba muat ulang.</p>';
        showToast(error.message || 'Kontak anggota gagal dimuat.', 'error');
    }
}

async function renderAdminChatRooms() {
    const container = getChatElement('admin-visitor-rooms');
    if (!container) return;
    container.innerHTML = '<p class="p-4 text-center text-xs text-slate-400">Memuat kontak...</p>';
    await loadChatContacts();
    adminChatContacts.sort((a, b) => a.name.localeCompare(b.name));

    if (!adminChatContacts.length) {
        container.innerHTML = '<p class="p-4 text-center text-xs text-slate-400">Belum ada kontak buku tamu untuk dihubungi.</p>';
        return;
    }

    container.innerHTML = adminChatContacts.map(contact => {
        const displayName = contact.name;
        const initial = displayName.charAt(0).toUpperCase();
        return `
        <button onclick="switchChatRoom(this.dataset.chatRoom)" data-chat-room="${escapeHtml(getAdminChatRoom(contact.email))}" class="w-full p-3 md:p-4 flex items-center gap-3 hover:bg-slate-50 border-b border-slate-100 transition-colors text-left chat-room-btn">
            <div class="w-10 h-10 md:w-12 md:h-12 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 text-lg md:text-xl font-black">${escapeHtml(initial)}</div>
            <div class="hidden md:block overflow-hidden"><h4 class="font-bold text-sm text-slate-800 truncate">${escapeHtml(displayName)}</h4><p class="text-[10px] text-slate-500 truncate">Chat Pribadi Visitor</p></div>
        </button>`;
    }).join('');
}

async function syncChatMessages() {
    const identity = getChatIdentity();
    if (!identity) return;

    try {
        const res = await getCachedData('Live_Chat', true);
        const allChats = (Array.isArray(res.data) ? res.data : [])
            .filter(chat => chat && typeof chat === 'object');
        const identityEmail = getChatEmail(identity);
        const identityId = String(identity.UserID || '').trim();
        let filteredChats;

        if (activeChatRoom === GLOBAL_CHAT_ROOM) {
            filteredChats = allChats.filter(chat => chat.Room === GLOBAL_CHAT_ROOM);
        } else if (identity.Role === 'SuperAdmin') {
            const contact = adminChatContacts.find(item => getAdminChatRoom(item.email) === activeChatRoom);
            if (!contact) return renderChatBubbles([]);
            filteredChats = allChats.filter(chat =>
                chat.Room === getAdminChatRoom(contact.email) ||
                chat.Room === `private:${contact.email}` ||
                (chat.Room === 'Admin' && (
                    getChatRecordEmail({ Email: chat.Sender_Email }) === contact.email ||
                    getChatRecordEmail({ Email: chat.Recipient_Email }) === contact.email ||
                    String(chat.Sender_ID || '') === contact.userId ||
                    String(chat.Recipient_ID || '') === contact.userId
                ))
            );
        } else {
            const room = activeChatRoom;
            filteredChats = allChats.filter(chat =>
                chat.Room === room ||
                (room === getAdminChatRoom(identity) && (
                    chat.Room === `private:${identityEmail}` ||
                    (chat.Room === 'Admin' && (
                        getChatRecordEmail({ Email: chat.Sender_Email }) === identityEmail ||
                        getChatRecordEmail({ Email: chat.Recipient_Email }) === identityEmail ||
                        String(chat.Sender_ID || '') === identityId ||
                        String(chat.Recipient_ID || '') === identityId
                    ))
                ))
            );
        }
        renderChatBubbles(filteredChats);
        chatSyncErrorShown = false;
    } catch (error) {
        console.error('Gagal memuat pesan chat:', error);
        const container = getChatElement('chat-messages-container');
        if (container) container.innerHTML = '<div class="text-center text-rose-500 text-xs my-auto">Pesan chat gagal dimuat. Periksa koneksi lalu coba lagi.</div>';
        if (!chatSyncErrorShown) showToast(error.message || 'Pesan chat gagal dimuat.', 'error');
        chatSyncErrorShown = true;
    }
}

function renderChatBubbles(chats) {
    const container = getChatElement('chat-messages-container');
    const identity = getChatIdentity();
    if (!container || !identity) return;
    if (chats.length === 0) {
        container.innerHTML = '<div class="text-center text-slate-400 text-xs my-auto"><i class="fas fa-comments text-4xl mb-3 opacity-50"></i><br>Belum ada obrolan. Mulai sapa!</div>';
        return;
    }
    const isAtBottom = container.scrollHeight - container.scrollTop <= container.clientHeight + 50;

    container.innerHTML = chats.map(c => {
        let isMe = false;
        if (identity.Role === 'SuperAdmin' && c.Sender_Role === 'SuperAdmin') isMe = true;
        else if (
            (identity.UserID && String(c.Sender_ID || '') === String(identity.UserID)) ||
            (getChatEmail(identity) && getChatRecordEmail({ Email: c.Sender_Email }) === getChatEmail(identity))
        ) isMe = true;
        const rawTime = String(c.Timestamp || '');
        const isoTimeMatch = rawTime.match(/T(\d{2}:\d{2})/);
        const time = rawTime.includes(' ')
          ? (rawTime.split(' ')[1] || '')
          : (isoTimeMatch ? isoTimeMatch[1] : '');
        const senderName = safeText(c.Sender_Name, 'Visitor');
        const senderAvatar = CHAT_PROFILE_AVATARS.includes(c.Sender_Avatar)
            ? c.Sender_Avatar
            : senderName.charAt(0).toUpperCase();
        const chatIdField = memoryCache.Live_Chat?.headers?.[0] || 'ChatID';
        const chatId = safeText(c[chatIdField] || c.ChatID || c.MessageID || c.ID, '');
        const adminActions = identity.Role === 'SuperAdmin' && chatId
          ? `<span class="ml-2 inline-flex items-center gap-2"><button type="button" onclick="editChatMessage(this)" data-chat-id="${escapeHtml(chatId)}" data-message="${escapeHtml(safeText(c.Message, ''))}" class="font-black underline decoration-dotted" aria-label="Ubah pesan" title="Ubah pesan">Ubah</button><button type="button" onclick="deleteChatMessage(this)" data-chat-id="${escapeHtml(chatId)}" class="font-black underline decoration-dotted text-rose-600" aria-label="Hapus pesan" title="Hapus pesan">Hapus</button></span>`
          : '';

        if (isMe) {
            return `<div class="flex justify-end mb-2 animate-fade-in"><div class="max-w-[85%] md:max-w-[75%] bg-emerald-100 text-slate-800 p-3 rounded-2xl rounded-tr-sm shadow-sm border border-emerald-200"><p class="text-[13px] leading-relaxed break-words">${escapeHtml(c.Message)}</p><p class="text-[9px] text-emerald-600 text-right mt-1 font-bold">${escapeHtml(time)} <i class="fas fa-check-double ml-1"></i>${adminActions}</p></div></div>`;
        } else {
            const isSenderAdmin = c.Sender_Role === 'SuperAdmin';
            return `<div class="flex justify-start items-end gap-2 mb-2 animate-fade-in"><span class="w-7 h-7 rounded-full bg-violet-100 text-violet-700 flex items-center justify-center text-sm font-bold shrink-0">${escapeHtml(senderAvatar)}</span><div class="max-w-[85%] md:max-w-[75%] bg-white text-slate-800 p-3 rounded-2xl rounded-tl-sm shadow-sm border border-slate-200"><p class="text-[10px] font-black ${isSenderAdmin ? 'text-blue-600' : 'text-emerald-600'} mb-1">${escapeHtml(senderName)} ${isSenderAdmin ? '<i class="fas fa-certificate text-[8px] text-blue-500"></i>' : ''}</p><p class="text-[13px] leading-relaxed break-words">${escapeHtml(c.Message)}</p><p class="text-[9px] text-slate-400 text-right mt-1 font-bold">${escapeHtml(time)}${adminActions}</p></div></div>`;
        }
    }).join('');

    if (isAtBottom) container.scrollTop = container.scrollHeight;
}

async function editChatMessage(button) {
    const messageId = button?.dataset.chatId?.trim();
    const currentMessage = button?.dataset.message || '';
    if (!messageId) return showToast('ID pesan chat tidak ditemukan.', 'error');
    const nextMessage = window.prompt('Ubah pesan chat', currentMessage);
    if (nextMessage === null) return;
    const message = nextMessage.trim();
    if (!message) return showToast('Pesan chat tidak boleh kosong.', 'warning');
    if (message === currentMessage) return;

    toggleLoader(true);
    try {
        const result = await apiCall('POST', {
            action: 'update',
            sheet: 'Live_Chat',
            user: currentUser?.UserID || 'System',
            data: { id: messageId, Message: message }
        });
        if (result?.status !== 'success') throw new Error(result?.message || 'Pesan chat gagal diubah.');
        invalidateCache('Live_Chat');
        await getCachedData('Live_Chat', true);
        await syncChatMessages();
        showToast('Pesan chat berhasil diubah.', 'success');
    } catch (error) {
        showToast(error.message || 'Pesan chat gagal diubah.', 'error');
    } finally {
        toggleLoader(false);
    }
}

async function deleteChatMessage(button) {
    const messageId = button?.dataset.chatId?.trim();
    if (!messageId) return showToast('ID pesan chat tidak ditemukan.', 'error');
    if (!window.confirm('Hapus pesan chat ini?')) return;

    toggleLoader(true);
    try {
        const result = await apiCall('POST', {
            action: 'softDelete',
            sheet: 'Live_Chat',
            user: currentUser?.UserID || 'System',
            data: { id: messageId }
        });
        if (result?.status !== 'success') throw new Error(result?.message || 'Pesan chat gagal dihapus.');
        invalidateCache('Live_Chat');
        await getCachedData('Live_Chat', true);
        await syncChatMessages();
        showToast('Pesan chat berhasil dihapus.', 'success');
    } catch (error) {
        showToast(error.message || 'Pesan chat gagal dihapus.', 'error');
    } finally {
        toggleLoader(false);
    }
}

async function sendChatMessage() {
    const input = getChatElement('chat-input-msg');
    const identity = getChatIdentity();
    if (!input || !identity) {
        showToast('Isi buku tamu terlebih dahulu untuk menggunakan chat.', 'warning');
        return;
    }
    const msg = input.value.trim();
    if (!msg) return;
    let targetRoom = activeChatRoom;
    let recipient = null;
    if (activeChatRoom === GLOBAL_CHAT_ROOM) {
        targetRoom = GLOBAL_CHAT_ROOM;
    } else if (identity.Role === 'SuperAdmin') {
        recipient = adminChatContacts.find(contact => getAdminChatRoom(contact.email) === activeChatRoom);
        if (!recipient) return showToast('Pilih kontak visitor terlebih dahulu.', 'warning');
        targetRoom = getAdminChatRoom(recipient.email);
    } else if (activeChatRoom === getAdminChatRoom(identity)) {
        targetRoom = getAdminChatRoom(identity);
    } else {
        recipient = memberChatContacts.find(contact => getMemberChatRoom(identity, contact) === activeChatRoom);
        if (!recipient) {
            showToast('Pilih kontak anggota terlebih dahulu.', 'warning');
            return;
        }
        targetRoom = getMemberChatRoom(identity, recipient);
    }
    input.value = '';
    
    const container = getChatElement('chat-messages-container');
    if (container) {
        container.innerHTML += `<div class="flex justify-end mb-2 opacity-50"><div class="max-w-[75%] bg-emerald-100 text-slate-800 p-3 rounded-2xl rounded-tr-sm shadow-sm border border-emerald-200"><p class="text-[13px] leading-relaxed">${escapeHtml(msg)}</p><p class="text-[9px] text-emerald-600 text-right mt-1 font-bold"><i class="fas fa-clock"></i></p></div></div>`;
        container.scrollTop = container.scrollHeight;
    }

    try {
        const senderName = identity.Role === 'SuperAdmin' && targetRoom.startsWith('private:admin:')
            ? 'Admin Support'
            : getChatDisplayName(identity);
        const result = await apiCall('POST', {
            action: 'insert',
            sheet: 'Live_Chat',
            user: identity.UserID || identity.Email,
            data: {
                Sender_ID: identity.UserID || identity.Email,
                Sender_Email: identity.Email || '',
                Sender_Name: senderName,
                Sender_Avatar: getChatAvatar(identity),
                Sender_Role: identity.Role || 'Visitor',
                Room: targetRoom,
                Message: msg,
                Recipient_ID: recipient?.userId || '',
                Recipient_Email: recipient?.email || ''
            }
        });
        if (result?.status === 'success') {
            syncChatMessages();
        } else {
            throw new Error(result?.message || 'Pesan tidak dapat disimpan.');
        }
    } catch (e) {
        showToast(e.message || 'Gagal mengirim pesan.', 'error');
        input.value = msg; 
    }
}
