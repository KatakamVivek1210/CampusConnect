import nodemailer from 'nodemailer';
import env from './env.js';

const isSmtpConfigured = Boolean(env.smtp.host && env.smtp.user && env.smtp.pass);

const transporter = isSmtpConfigured
  ? nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    })
  : null;

export const sendEmail = async ({ to, subject, html, text }) => {
  if (!transporter) {
    if (!env.isTest) {
      console.info(`[Mailer:dev-fallback] To=${to} | Subject="${subject}"`);
    }
    return { delivered: false, mode: 'console-fallback' };
  }

  const info = await transporter.sendMail({
    from: env.smtp.from,
    to,
    subject,
    html,
    text,
  });

  return { delivered: true, messageId: info.messageId };
};

export { isSmtpConfigured };
