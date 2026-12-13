import nodemailer, { type Transporter } from 'nodemailer';
import { logger } from './logger.ts';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

const globalForMail = globalThis as unknown as { sigilMailer?: Transporter };

function getTransport(): Transporter {
  if (!globalForMail.sigilMailer) {
    const url = process.env.SMTP_URL;
    if (!url) throw new Error('SMTP_URL is not set');
    globalForMail.sigilMailer = nodemailer.createTransport(url);
  }
  return globalForMail.sigilMailer;
}

/** Sends an email. Throws on transport failure so callers can surface a real error to the user. */
export async function sendEmail(message: EmailMessage): Promise<void> {
  const from = process.env.MAIL_FROM;
  if (!from) throw new Error('MAIL_FROM is not set');
  try {
    await getTransport().sendMail({ from, ...message });
  } catch (error) {
    logger.error({ err: error, subject: message.subject }, 'email delivery failed');
    throw error;
  }
}

// ─── Templates ───────────────────────────────────────────────────────────────

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

interface LayoutInput {
  heading: string;
  paragraphs: string[];
  action?: { label: string; url: string };
  footnote?: string;
}

/** Minimal, client-safe email layout. All inputs are treated as plain text and escaped. */
export function renderEmail(input: LayoutInput): { html: string; text: string } {
  const paragraphs = input.paragraphs
    .map((p) => `<p style="margin:0 0 16px;line-height:1.6">${escapeHtml(p)}</p>`)
    .join('');
  const action = input.action
    ? `<p style="margin:24px 0"><a href="${escapeHtml(input.action.url)}" style="display:inline-block;background:#d9a441;color:#14120f;padding:10px 18px;border-radius:6px;font-weight:600;text-decoration:none">${escapeHtml(input.action.label)}</a></p>
       <p style="margin:0 0 16px;font-size:12px;color:#6b6b6b;word-break:break-all">${escapeHtml(input.action.url)}</p>`
    : '';
  const footnote = input.footnote
    ? `<p style="margin:24px 0 0;font-size:12px;color:#6b6b6b">${escapeHtml(input.footnote)}</p>`
    : '';
  const html = `<!doctype html><html><body style="margin:0;background:#f5f4f1;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1b1a18">
  <div style="max-width:520px;margin:0 auto;padding:32px 24px">
    <div style="font-weight:700;letter-spacing:0.08em;font-size:13px;margin-bottom:24px">SIGIL</div>
    <div style="background:#ffffff;border:1px solid #e4e2dc;border-radius:8px;padding:28px">
      <h1 style="margin:0 0 16px;font-size:18px">${escapeHtml(input.heading)}</h1>
      ${paragraphs}${action}${footnote}
    </div>
  </div></body></html>`;
  const text = [
    input.heading,
    '',
    ...input.paragraphs,
    ...(input.action ? ['', `${input.action.label}: ${input.action.url}`] : []),
    ...(input.footnote ? ['', input.footnote] : []),
  ].join('\n');
  return { html, text };
}

export const emailTemplates = {
  verifyEmail: (url: string) =>
    renderEmail({
      heading: 'Confirm your email address',
      paragraphs: ['Confirm this address to finish setting up your Sigil account.'],
      action: { label: 'Confirm email', url },
      footnote:
        'This link expires in 24 hours. If you did not create an account, ignore this email.',
    }),
  resetPassword: (url: string) =>
    renderEmail({
      heading: 'Reset your password',
      paragraphs: ['Someone (hopefully you) asked to reset the password for your Sigil account.'],
      action: { label: 'Choose a new password', url },
      footnote:
        'This link expires in 30 minutes and works once. If you did not ask for this, you can ignore this email — your password stays the same.',
    }),
  deleteAccount: (url: string) =>
    renderEmail({
      heading: 'Confirm account deletion',
      paragraphs: [
        'You asked to permanently delete your Sigil account. Workspaces where you are the only member will be deleted with it. This cannot be undone.',
      ],
      action: { label: 'Delete my account', url },
      footnote: 'This link expires in 1 hour. If you did not ask for this, change your password.',
    }),
  invitation: (input: { workspaceName: string; inviterName: string; role: string; url: string }) =>
    renderEmail({
      heading: `Join ${input.workspaceName} on Sigil`,
      paragraphs: [
        `${input.inviterName} invited you to the ${input.workspaceName} workspace as ${input.role.toLowerCase()}.`,
      ],
      action: { label: 'Accept invitation', url: input.url },
      footnote: 'This invitation expires in 7 days.',
    }),
};
