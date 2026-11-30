(function () {
  const AUTH_SESSION_KEY = 'zexraps_auth_session';
  const AUTH_USER_ID_KEY = 'zexraps_auth_user_id';

  function getSessionToken() {
    let guestSessionToken = '';
    try {
      guestSessionToken = JSON.parse(sessionStorage.getItem('zexraps_guest_session') || 'null')?.sessionToken || '';
    } catch (error) {
      console.warn('Sesi tamu tidak valid di browser.', error);
    }
    return sessionStorage.getItem(AUTH_SESSION_KEY) || guestSessionToken;
  }

  async function sendRequest(payload, method) {
    const apiUrl = window.RPA_API_URL;
    if (!apiUrl || !apiUrl.includes('script.google.com/macros/s/')) {
      throw new Error('URL Web App Apps Script belum diatur di js/app-config.js.');
    }

    const requestPayload = { ...payload };
    const sessionToken = getSessionToken();
    if (sessionToken && !requestPayload.sessionToken) requestPayload.sessionToken = sessionToken;

    let targetUrl = apiUrl;
    const options = {
      method,
      redirect: 'follow',
      cache: 'no-store'
    };

    if (method === 'GET') {
      const params = new URLSearchParams();
      Object.entries(requestPayload).forEach(([key, value]) => {
        if (value === undefined || value === null) return;
        params.set(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
      });
      params.set('_t', String(Date.now()));
      targetUrl += (targetUrl.includes('?') ? '&' : '?') + params.toString();
    } else {
      options.headers = { 'Content-Type': 'text/plain;charset=utf-8' };
      options.body = JSON.stringify(requestPayload);
    }

    const response = await fetch(targetUrl, options);
    const text = await response.text();
    let result;
    try {
      result = JSON.parse(text);
    } catch {
      throw new Error(`Respons Apps Script bukan JSON yang valid (HTTP ${response.status}).`);
    }

    if (!response.ok || result?.status !== 'success') {
      throw new Error(result?.message || `Permintaan Apps Script gagal (HTTP ${response.status}).`);
    }
    return result;
  }

  async function apiCall(actionOrPayload, extraPayload = {}) {
    let method = 'POST';
    const payload = actionOrPayload && typeof actionOrPayload === 'object'
      ? { ...actionOrPayload }
      : { ...extraPayload };

    if (typeof actionOrPayload === 'string') {
      const requestedMethod = actionOrPayload.toUpperCase();
      if (requestedMethod === 'GET' || requestedMethod === 'POST') {
        method = requestedMethod;
      } else {
        payload.action = actionOrPayload;
      }
    }

    if (payload.action === 'restoreSession') {
      const authToken = sessionStorage.getItem(AUTH_SESSION_KEY) || '';
      const userId = sessionStorage.getItem(AUTH_USER_ID_KEY) || '';
      if (!authToken || !userId) {
        return { status: 'success', authenticated: false, user: null };
      }

      const users = await sendRequest({ action: 'getData', sheet: 'Users' }, 'GET');
      const user = (users.data || []).find(record =>
        String(record.UserID || '') === userId && Boolean(record.Email)
      );
      return {
        status: 'success',
        authenticated: Boolean(user),
        user: user || null
      };
    }

    if (payload.action === 'getData') method = 'GET';
    return sendRequest(payload, method);
  }

  window.apiCall = apiCall;
})();
