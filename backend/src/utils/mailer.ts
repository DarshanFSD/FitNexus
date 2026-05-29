import nodemailer from "nodemailer";

function createTransport() {
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;
  const host = process.env.EMAIL_HOST || "smtp.gmail.com";
  const port = parseInt(process.env.EMAIL_PORT || "587");
  if (!user || !pass) return null;
  return nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
}

export async function sendResetCode(
  toEmail: string, userName: string, code: string
): Promise<{ sent: boolean; devCode?: string }> {
  const transport = createTransport();

  const html = `<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;background:#f1f5f9;margin:0;padding:32px 0;">
  <div style="max-width:480px;margin:auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
    <div style="background:linear-gradient(135deg,#059669,#0284c7);padding:32px 40px;text-align:center;">
      <div style="font-size:28px;font-weight:900;color:#fff;letter-spacing:2px;">FITNEXUS</div>
      <div style="color:rgba(255,255,255,0.85);font-size:13px;margin-top:4px;">Track · Connect · Achieve</div>
    </div>
    <div style="padding:36px 40px;">
      <p style="font-size:16px;color:#0f172a;margin:0 0 8px;">Hi <strong>${userName}</strong>,</p>
      <p style="font-size:14px;color:#475569;margin:0 0 28px;line-height:1.6;">
        We received a request to reset your FitNexus password.<br>Use the code below — it expires in <strong>15 minutes</strong>.
      </p>
      <div style="background:#f8fafc;border:2px dashed #059669;border-radius:12px;padding:28px 20px;text-align:center;margin-bottom:28px;">
        <div style="font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:2px;margin-bottom:12px;">Your Reset Code</div>
        <div style="font-size:48px;font-weight:900;color:#059669;letter-spacing:16px;font-family:monospace;">${code}</div>
      </div>
      <p style="font-size:13px;color:#64748b;line-height:1.6;margin:0;">
        Enter this code on the password reset page with your new password.<br>
        If you didn't request this, you can safely ignore this email.
      </p>
    </div>
    <div style="background:#f8fafc;padding:20px 40px;text-align:center;border-top:1px solid #e2e8f0;">
      <p style="font-size:11px;color:#94a3b8;margin:0;">© ${new Date().getFullYear()} FitNexus · Automated message, do not reply.</p>
    </div>
  </div>
</body></html>`;

  const text = `Hi ${userName},\n\nYour FitNexus password reset code is: ${code}\n\nExpires in 15 minutes. If you didn't request this, ignore this email.`;

  if (!transport) {
    console.log(`\n📧 [DEV MODE — no email configured]`);
    console.log(`   Reset code for ${toEmail}: ${code}`);
    console.log(`   Add EMAIL_USER + EMAIL_PASS to .env to send real emails.\n`);
    return { sent: false, devCode: code };
  }

  await transport.sendMail({
    from: `"FitNexus" <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: "Your FitNexus Password Reset Code",
    text, html,
  });
  return { sent: true };
}
