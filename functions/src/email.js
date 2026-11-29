const { APP_CONFIG } = require('./config');
const { escapeHtml } = require('./utils');

function getEmailConfig(config) {
  const { RESEND_API_KEY, EMAIL_FROM } = config || {};
  if (!RESEND_API_KEY || !EMAIL_FROM) {
    throw new Error('Email belum dikonfigurasi. Atur RESEND_API_KEY dan EMAIL_FROM pada environment Vercel.');
  }
  return { RESEND_API_KEY, EMAIL_FROM };
}

async function sendEmail(email, subject, html, config) {
  const { RESEND_API_KEY, EMAIL_FROM } = getEmailConfig(config);
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json'
    },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      from: `${APP_CONFIG.senderName} <${EMAIL_FROM}>`,
      to: [email],
      subject,
      html
    })
  });

  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    const reason = String(result.message || result.name || `HTTP ${response.status}`);
    throw new Error(`Layanan email menolak pengiriman: ${reason}`);
  }
}

function wrapLayout(title, badge, body) {
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"></head>
    <body style="margin:0;padding:24px;background:#0f172a;font-family:Arial,sans-serif;color:#1e293b">
      <table role="presentation" width="100%" style="max-width:560px;margin:auto;background:#fff;border-radius:20px;overflow:hidden">
        <tr><td style="padding:28px;background:#1e3a8a;color:#fff;text-align:center">
          <div style="font-size:11px;color:#bfdbfe">${escapeHtml(badge)}</div>
          <h1 style="font-size:22px">${escapeHtml(title)}</h1>
          <p style="font-size:12px">${escapeHtml(APP_CONFIG.siteName)}</p>
        </td></tr><tr><td style="padding:28px">${body}</td></tr>
        <tr><td style="padding:16px;background:#f8fafc;text-align:center;font-size:11px;color:#64748b">Email otomatis. Mohon tidak membalas.</td></tr>
      </table>
    </body></html>`;
}

async function sendOtpEmail(email, fullName, code, emailConfig) {
  const body = `<p>Halo, <strong>${escapeHtml(fullName || 'Pengunjung')}</strong>.</p>
    <p>Gunakan kode OTP di bawah untuk verifikasi email:</p>
    <p style="padding:18px;background:#eff6ff;text-align:center;font-size:32px;font-weight:bold;letter-spacing:10px">${code}</p>
    <p>Kode berlaku selama ${APP_CONFIG.otpExpirySeconds / 60} menit. Jangan bagikan kode ini.</p>`;
  await sendEmail(
    email,
    `[${code}] Kode Verifikasi OTP - ${APP_CONFIG.siteName}`,
    wrapLayout('Verifikasi Identitas', 'Keamanan OTP', body),
    emailConfig
  );
}

async function sendNoticeEmail(email, title, message, emailConfig) {
  await sendEmail(
    email,
    `${title} - ${APP_CONFIG.siteName}`,
    wrapLayout(title, 'Pemberitahuan', `<p>${escapeHtml(message)}</p>`),
    emailConfig
  );
}

module.exports = { sendOtpEmail, sendNoticeEmail };
