let activeChatRoom = 'Global';
let chatSyncTimer = null;

function getChatIdentity() {
    if (currentUser) return currentUser;
    if (currentGuest?.FullName && currentGuest?.Email) return currentGuest;
    return null;
}

function buildChatUI(roleContext) {
    const adminRooms = roleContext === 'admin' ? '<div id="admin-visitor-rooms" class="flex flex-col"></div>' : '';
    const stdRooms = roleContext !== 'admin' ? `
        <button onclick="switchChatRoom('Global')" data-chat-room="Global" class="w-full p-3 md:p-4 flex items-center gap-3 hover:bg-slate-50 border-b border-slate-100 transition-colors text-left chat-room-btn active bg-emerald-50" id="room-btn-Global">
            <div class="w-10 h-10 md:w-12 md:h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 text-lg md:text-xl"><i class="fas fa-globe"></i></div>
            <div class="hidden md:block overflow-hidden"><h4 class="font-bold text-sm text-slate-800 truncate">Global Publik</h4><p class="text-[10px] text-slate-500 truncate">Grup Semua Orang</p></div>
        </button>
        <button onclick="switchChatRoom('Admin')" data-chat-room="Admin" class="w-full p-3 md:p-4 flex items-center gap-3 hover:bg-slate-50 border-b border-slate-100 transition-colors text-left chat-room-btn" id="room-btn-Admin">
            <div class="w-10 h-10 md:w-12 md:h-12 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0 text-lg md:text-xl"><i class="fas fa-user-shield"></i></div>
            <div class="hidden md:block overflow-hidden"><h4 class="font-bold text-sm text-slate-800 truncate">Admin Support</h4><p class="text-[10px] text-slate-500 truncate">Hubungi Admin</p></div>
        </button>
    ` : '';

    return `
    <div class="chat-layout w-full bg-slate-100 rounded-2xl sm:rounded-3xl shadow-sm flex overflow-hidden border border-slate-200 animate-fade-in">
      <div class="chat-sidebar w-[70px] md:w-1/3 bg-white border-r border-slate-200 flex flex-col h-full shrink-0 z-10">
        <div class="h-14 sm:h-16 bg-slate-50 border-b border-slate-200 flex items-center px-4 font-black text-slate-700 shrink-0 justify-center md:justify-start">
          <span>Ruang Chat</span>
            </div>
            <div class="overflow-y-auto flex-1 custom-scrollbar" id="chat-room-list">
                ${roleContext === 'admin' ? stdRooms + adminRooms : stdRooms}
            </div>
        </div>
      <div class="chat-conversation flex-1 min-w-0 bg-[url('https://i.pinimg.com/originals/8c/98/99/8c98994518b575bfd8c949e91d20548b.jpg')] bg-cover bg-center flex flex-col relative h-full">
            <div class="absolute inset-0 bg-white/60 backdrop-blur-[2px]"></div>
        <div class="h-14 sm:h-16 bg-slate-50/90 backdrop-blur-md border-b border-slate-200 flex items-center justify-between px-3 sm:px-4 shrink-0 shadow-sm z-10">
                <div class="flex items-center gap-3">
            <button type="button" onclick="showChatRooms()" class="chat-room-back w-10 h-10 rounded-xl bg-white border border-slate-200 text-slate-600 items-center justify-center" aria-label="Kembali ke daftar chat" title="Daftar chat"><i class="fas fa-arrow-left"></i></button>
                    <div class="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center" id="chat-header-bg"><i class="fas fa-globe" id="chat-header-icon"></i></div>
                    <div><h4 class="font-bold text-slate-800 text-sm" id="chat-header-title">Global Publik</h4><p class="text-[10px] text-emerald-600 font-bold" id="chat-header-status">Online</p></div>
                </div>
            </div>
            <div class="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar z-10 flex flex-col" id="chat-messages-container"></div>
        <div class="bg-slate-50 p-2.5 sm:p-3 border-t border-slate-200 flex items-end gap-2 shrink-0 z-10">
          <textarea id="chat-input-msg" rows="1" placeholder="Tulis pesan..." class="flex-1 min-w-0 resize-none rounded-xl sm:rounded-2xl bg-white border border-slate-300 py-3 px-3 sm:px-4 text-sm outline-none focus:border-emerald-500 max-h-24 custom-scrollbar shadow-inner"></textarea>
          <button onclick="sendChatMessage()" class="w-11 h-11 sm:w-12 sm:h-12 rounded-xl sm:rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 hover:bg-emerald-600 transition-colors shadow-md" aria-label="Kirim pesan" title="Kirim"><i class="fas fa-paper-plane"></i></button>
            </div>
        </div>
    </div>`;
}

  function showChatRooms() {
    document.querySelectorAll('.chat-layout').forEach(layout => layout.classList.add('show-chat-rooms'));
  }

function switchChatRoom(room) {
    activeChatRoom = room;
    document.querySelectorAll('.chat-layout').forEach(layout => layout.classList.remove('show-chat-rooms'));
    document.querySelectorAll('.chat-room-btn').forEach(btn => {
        const isCurrent = btn.dataset.chatRoom === room;
        btn.classList.toggle('bg-emerald-50', isCurrent);
        btn.classList.toggle('active', isCurrent);
    });

    const title = document.getElementById('chat-header-title');
    const icon = document.getElementById('chat-header-icon');
    const bg = document.getElementById('chat-header-bg');
    
    if (room === 'Global') {
        if(title) title.innerText = 'Global Publik';
        if(icon) icon.className = 'fas fa-globe';
        if(bg) bg.className = 'w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center';
    } else if (room === 'Admin') {
        if(title) title.innerText = 'Admin Support';
        if(icon) icon.className = 'fas fa-user-shield';
        if(bg) bg.className = 'w-10 h-10 rounded-full bg-blue-500 text-white flex items-center justify-center';
    } else {
        if(title) title.innerText = 'Visitor: ' + room;
        if(icon) icon.className = 'fas fa-user';
        if(bg) bg.className = 'w-10 h-10 rounded-full bg-slate-700 text-white flex items-center justify-center';
    }

    const container = document.getElementById('chat-messages-container');
    if (container) container.innerHTML = '<div class="text-center text-slate-500 text-xs my-auto"><i class="fas fa-spinner fa-spin text-2xl mb-2"></i><br>Membuka ruangan...</div>';
    syncChatMessages();
}

async function renderAdminChatRooms() {
    const container = document.getElementById('admin-visitor-rooms');
    if (!container) return;
    const res = await getCachedData('Users', false);
    const visitors = (res.data || []).filter(u => u.Role !== 'SuperAdmin');
    
    container.innerHTML = visitors.map(v => {
        const displayName = safeText(v.FullName || v.Username, 'Visitor');
        const userId = safeText(v.UserID, '-');
        const initial = displayName.charAt(0).toUpperCase();
        return `
        <button onclick="switchChatRoom(this.dataset.chatRoom)" data-chat-room="${escapeHtml(displayName)}" class="w-full p-3 md:p-4 flex items-center gap-3 hover:bg-slate-50 border-b border-slate-100 transition-colors text-left chat-room-btn">
            <div class="w-10 h-10 md:w-12 md:h-12 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 text-lg md:text-xl font-black">${escapeHtml(initial)}</div>
            <div class="hidden md:block overflow-hidden"><h4 class="font-bold text-sm text-slate-800 truncate">${escapeHtml(displayName)}</h4><p class="text-[10px] text-slate-500 truncate">ID: ${escapeHtml(userId)}</p></div>
        </button>`;
    }).join('');
}

async function syncChatMessages() {
    const identity = getChatIdentity();
    if (!identity) return;

    try {
        const res = await getCachedData('Live_Chat', true);
        const allChats = res.data || [];
        let filteredChats = [];
        
        if (activeChatRoom === 'Global') {
            filteredChats = allChats.filter(c => c.Room === 'Global');
        } else if (activeChatRoom === 'Admin') {
            if (identity.Role === 'SuperAdmin') filteredChats = allChats.filter(c => c.Room === 'Admin');
            else filteredChats = allChats.filter(c => c.Room === 'Admin' && (c.Sender_Name === identity.FullName || c.Sender_ID === identity.UserID || c.Sender_Email === identity.Email || c.Sender_Name === 'Admin Support'));
        } else {
            const selectedVisitor = (memoryCache.Users?.data || []).find(user => safeText(user.FullName || user.Username, 'Visitor') === activeChatRoom);
            filteredChats = allChats.filter(c =>
                c.Room === activeChatRoom ||
                ((c.Sender_Name === activeChatRoom || c.Sender_ID === activeChatRoom || c.Sender_Email === activeChatRoom) && c.Room === 'Admin') ||
                (selectedVisitor && c.Room === 'Admin' && c.Recipient_ID === selectedVisitor.UserID)
            );
        }
        renderChatBubbles(filteredChats);
    } catch (e) {}
}

function renderChatBubbles(chats) {
    const container = document.getElementById('chat-messages-container');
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
        else if (c.Sender_Name === identity.FullName || c.Sender_ID === identity.UserID || c.Sender_Email === identity.Email) isMe = true;
        const rawTime = String(c.Timestamp || '');
        const isoTimeMatch = rawTime.match(/T(\d{2}:\d{2})/);
        const time = rawTime.includes(' ')
          ? (rawTime.split(' ')[1] || '')
          : (isoTimeMatch ? isoTimeMatch[1] : '');
        const chatIdField = memoryCache.Live_Chat?.headers?.[0] || 'ChatID';
        const chatId = safeText(c[chatIdField] || c.ChatID || c.MessageID || c.ID, '');
        const adminActions = identity.Role === 'SuperAdmin' && chatId
          ? `<span class="ml-2 inline-flex items-center gap-2"><button type="button" onclick="editChatMessage(this)" data-chat-id="${escapeHtml(chatId)}" data-message="${escapeHtml(safeText(c.Message, ''))}" class="font-black underline decoration-dotted" aria-label="Ubah pesan" title="Ubah pesan">Ubah</button><button type="button" onclick="deleteChatMessage(this)" data-chat-id="${escapeHtml(chatId)}" class="font-black underline decoration-dotted text-rose-600" aria-label="Hapus pesan" title="Hapus pesan">Hapus</button></span>`
          : '';

        if (isMe) {
            return `<div class="flex justify-end mb-2 animate-fade-in"><div class="max-w-[85%] md:max-w-[75%] bg-emerald-100 text-slate-800 p-3 rounded-2xl rounded-tr-sm shadow-sm border border-emerald-200"><p class="text-[13px] leading-relaxed break-words">${escapeHtml(c.Message)}</p><p class="text-[9px] text-emerald-600 text-right mt-1 font-bold">${escapeHtml(time)} <i class="fas fa-check-double ml-1"></i>${adminActions}</p></div></div>`;
        } else {
            const isSenderAdmin = c.Sender_Role === 'SuperAdmin';
            return `<div class="flex justify-start mb-2 animate-fade-in"><div class="max-w-[85%] md:max-w-[75%] bg-white text-slate-800 p-3 rounded-2xl rounded-tl-sm shadow-sm border border-slate-200"><p class="text-[10px] font-black ${isSenderAdmin ? 'text-blue-600' : 'text-emerald-600'} mb-1">${escapeHtml(c.Sender_Name)} ${isSenderAdmin ? '<i class="fas fa-certificate text-[8px] text-blue-500"></i>' : ''}</p><p class="text-[13px] leading-relaxed break-words">${escapeHtml(c.Message)}</p><p class="text-[9px] text-slate-400 text-right mt-1 font-bold">${escapeHtml(time)}${adminActions}</p></div></div>`;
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
    const input = document.getElementById('chat-input-msg');
    const identity = getChatIdentity();
    if (!input || !identity) {
        showToast('Isi buku tamu terlebih dahulu untuk menggunakan chat.', 'warning');
        return;
    }
    const msg = input.value.trim();
    if (!msg) return;
    input.value = ''; 
    
    const container = document.getElementById('chat-messages-container');
    container.innerHTML += `<div class="flex justify-end mb-2 opacity-50"><div class="max-w-[75%] bg-emerald-100 text-slate-800 p-3 rounded-2xl rounded-tr-sm shadow-sm border border-emerald-200"><p class="text-[13px] leading-relaxed">${escapeHtml(msg)}</p><p class="text-[9px] text-emerald-600 text-right mt-1 font-bold"><i class="fas fa-clock"></i></p></div></div>`;
    container.scrollTop = container.scrollHeight;

    let targetRoom = activeChatRoom;
    if (identity.Role === 'SuperAdmin' && activeChatRoom !== 'Global' && activeChatRoom !== 'Admin') targetRoom = 'Admin';
    const recipient = identity.Role === 'SuperAdmin' && targetRoom === 'Admin'
        ? (memoryCache.Users?.data || []).find(user => safeText(user.FullName || user.Username, 'Visitor') === activeChatRoom)
        : null;

    try {
        const senderName = identity.Role === 'SuperAdmin' ? 'Admin Support' : identity.FullName;
        const result = await apiCall('POST', {
            action: 'insert',
            sheet: 'Live_Chat',
            user: identity.UserID || identity.Email,
            data: {
                Sender_ID: identity.UserID || identity.Email,
                Sender_Email: identity.Email || '',
                Sender_Name: senderName,
                Sender_Role: identity.Role || 'Visitor',
                Room: targetRoom,
                Message: msg,
                Recipient_ID: recipient?.UserID || '',
                Recipient_Email: recipient?.Email || ''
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
