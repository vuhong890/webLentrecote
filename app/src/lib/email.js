import nodemailer from 'nodemailer';

// Create transporters outside the function to reuse connection pools.
// This prevents Gmail from dropping connections when multiple emails are sent quickly.
const transporter = nodemailer.createTransport({
  service: 'gmail',
  pool: true,
  maxConnections: 5,
  maxMessages: 100,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const transporter2 = process.env.EMAIL_USER_2 && process.env.EMAIL_PASS_2
  ? nodemailer.createTransport({
      service: 'gmail',
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
      auth: {
        user: process.env.EMAIL_USER_2,
        pass: process.env.EMAIL_PASS_2,
      },
    })
  : null;

export const sendEmail = async ({ to, subject, html, text, branch = 'branch_1', replyTo = null }) => {
  const isBranch2 = branch === 'branch_2';
  const useBranch2Smtp = isBranch2 && Boolean(transporter2 && process.env.EMAIL_USER_2 && process.env.EMAIL_PASS_2);

  const activeTransporter = useBranch2Smtp ? transporter2 : transporter;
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

  try {
    const info = await activeTransporter.sendMail(mailOptions);
    return { success: true, info };
  } catch (error) {
    console.error('Error sending email:', error);
    return { success: false, error };
  }
};
