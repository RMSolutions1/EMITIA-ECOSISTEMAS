export async function sendPasswordResetEmail(email: string, tempPassword: string): Promise<boolean> {
  const apiKey = process.env.ABACUSAI_API_KEY;
  const appId = process.env.WEB_APP_ID;
  const notificationId = process.env.NOTIF_ID_PASSWORD_RESET || process.env.NOTIF_ID_ENVO_DE_COMPROBANTE;

  if (!apiKey || !appId || !notificationId) {
    console.error('[Email] Missing ABACUSAI_API_KEY, WEB_APP_ID or NOTIF_ID_PASSWORD_RESET');
    return false;
  }

  const appUrl = process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://emitia.com.ar';
  const hostname = (() => {
    try {
      return new URL(appUrl).hostname;
    } catch {
      return 'emitia.com.ar';
    }
  })();

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;">
      <div style="background:#0f172a;color:#fff;padding:20px 24px;border-radius:8px 8px 0 0;">
        <h1 style="margin:0;font-size:20px;">EMITIA</h1>
      </div>
      <div style="padding:24px;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px;">
        <p style="color:#334155;">Recibimos una solicitud para restablecer tu contraseña.</p>
        <p style="color:#334155;">Tu contraseña temporal es:</p>
        <p style="font-size:22px;font-weight:700;letter-spacing:1px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 16px;">${tempPassword}</p>
        <p style="color:#64748b;font-size:13px;">Ingresá en <a href="${appUrl}/login">${appUrl}/login</a> y cambiá tu contraseña desde Configuración.</p>
        <p style="color:#94a3b8;font-size:12px;margin-top:20px;">Si no solicitaste este cambio, ignorá este email.</p>
      </div>
    </div>
  `;

  try {
    const res = await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deployment_token: apiKey,
        app_id: appId,
        notification_id: notificationId,
        subject: 'Restablecé tu contraseña — EMITIA',
        body: html,
        is_html: true,
        recipient_email: email,
        sender_email: `noreply@${hostname}`,
        sender_alias: 'EMITIA',
      }),
    });

    const data = await res.json();
    return !!(data.success || data.notification_disabled);
  } catch (err) {
    console.error('[Email] Password reset send error:', err);
    return false;
  }
}
