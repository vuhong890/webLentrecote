import nodemailer from 'nodemailer';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isTransientSmtpError(error) {
  const code = Number(error?.responseCode);
  const msg = String(error?.message || '');
  return (
    (code >= 400 && code < 500) ||
    /\b451\b|\b421\b|temporarily rejected|ECONNRESET|ETIMEDOUT|ESOCKET|ECONNECTION/i.test(msg)
  );
}

export const sendEmail = async ({ to, subject, html, text, branch = 'branch_1', replyTo = null }) => {
  const isBranch2 = branch === 'branch_2';
  const useBranch2Smtp = isBranch2 && Boolean(process.env.EMAIL_USER_2 && process.env.EMAIL_PASS_2);

  const senderUser = useBranch2Smtp ? process.env.EMAIL_USER_2 : process.env.EMAIL_USER;
  const senderPass = useBranch2Smtp ? process.env.EMAIL_PASS_2 : process.env.EMAIL_PASS;

  if (!senderUser || !senderPass) {
    console.warn('EMAIL_USER or EMAIL_PASS is not set. Email not sent.');
    return { success: false, error: 'Email configuration is missing.' };
  }

  // Generate plain-text fallback from HTML to improve deliverability and spam score
  const plainText = text || (html
    ? html
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/p>/gi, '\n\n')
        .replace(/<\/li>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
    : '');

  const senderName = isBranch2 ? "L'Entrecôte Woodfired Meatery" : "L'Entrecôte Booking";
  const mailOptions = {
    from: `"${senderName}" <${senderUser}>`,
    replyTo: replyTo || senderUser,
    to,
    subject,
    text: plainText,
    html,
  };

  // Không dùng pool trên Vercel Serverless (tránh socket cũ bị treo gây lỗi 451 4.3.0)
  // Tự động thử lại tối đa 2 lần (cách nhau 1.5s) nếu Gmail báo lỗi tạm 4xx
  const maxAttempts = 3;
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const activeTransporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: senderUser,
        pass: senderPass,
      },
    });

    try {
      const info = await activeTransporter.sendMail(mailOptions);
      return { success: true, info };
    } catch (error) {
      lastError = error;
      console.error(`Error sending email (attempt ${attempt}/${maxAttempts}):`, error?.message || error);
      if (attempt < maxAttempts && isTransientSmtpError(error)) {
        await sleep(1500 * attempt);
        continue;
      }
      break;
    } finally {
      activeTransporter.close();
    }
  }

  return { success: false, error: lastError };
};
