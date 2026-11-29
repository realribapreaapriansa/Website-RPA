(function () {
  async function apiCall(actionOrPayload, extraPayload = {}) {
    const apiUrl = window.RPA_API_URL;
    if (!apiUrl || apiUrl.includes('YOUR-VERCEL-PROJECT')) {
      throw new Error('URL API Vercel belum diatur pada js/firebase-config.js.');
    }

    const payload = actionOrPayload && typeof actionOrPayload === 'object'
      ? { ...actionOrPayload }
      : { ...extraPayload };

    if (typeof actionOrPayload === 'string' && !['GET', 'POST'].includes(actionOrPayload.toUpperCase())) {
      payload.action = actionOrPayload;
    }

    let guestSessionToken = '';
    try {
      guestSessionToken = JSON.parse(sessionStorage.getItem('zexraps_guest_session') || 'null')?.sessionToken || '';
    } catch (error) {
      console.warn('Sesi tamu tidak valid di browser.', error);
    }
    const sessionToken = sessionStorage.getItem('zexraps_auth_session') || guestSessionToken;
    if (sessionToken && !payload.sessionToken) payload.sessionToken = sessionToken;

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    let result;
    try {
      result = await response.json();
    } catch {
      throw new Error(`Respons server tidak valid (HTTP ${response.status}).`);
    }

    if (!response.ok || result?.status !== 'success') {
      throw new Error(result?.message || `Permintaan gagal (HTTP ${response.status}).`);
    }
    return result;
  }

  window.apiCall = apiCall;
})();
