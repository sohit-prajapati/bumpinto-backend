import { transporter } from '../config/mailer';
import { GMAIL_USER } from '../config/env';
import logger from '../config/logger';

const FROM = `"BumpInto" <${GMAIL_USER}>`;
const OTP_TTL_MINUTES = 10;

// ── Brand tokens — mirrors app_frontend/src/theme/tokens.ts (dark "Midnight
// Plum" palette). Hardcoded rather than theme-switched, same call the app
// makes for its own Welcome screen: the first impression should look
// identical everywhere, regardless of the recipient's own light/dark mode. ──
const c = {
  bg: '#131018',        // plum950
  surface: '#1C1824',   // plum900
  surfaceAlt: '#262130', // plum800
  border: '#322C3E',    // plum700
  textPrimary: '#F4F1F7',   // mist100
  textSecondary: '#ABA3B8', // mist400
  textTertiary: '#7A7288',  // mist600
  brand: '#E0355F',     // ember500
  brandLight: '#F0577B', // ember400
  brandTonal: 'rgba(224, 53, 95, 0.14)',
  coral: '#FF7A59',
  danger: '#F26669',
  dangerTonal: 'rgba(242, 102, 105, 0.12)',
  onBrand: '#FFFFFF',
};

const fontSerif = "Georgia, 'Times New Roman', serif";
const fontSans = "'Segoe UI', Helvetica, Arial, sans-serif";

// ── Shared layout wrapper ──────────────────────────────────────────────────

const layout = (title: string, body: string): string => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <meta name="color-scheme" content="dark"/>
  <meta name="supported-color-schemes" content="dark"/>
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:${c.bg};font-family:${fontSans};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${c.bg};padding:40px 16px;">
    <tr><td align="center">
      <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="width:480px;max-width:100%;background-color:${c.surface};border:1px solid ${c.border};border-radius:20px;overflow:hidden;">

        <tr>
          <td style="background-color:${c.brand};background-image:linear-gradient(135deg,${c.coral} 0%,${c.brand} 100%);padding:32px 40px;text-align:center;">
            <p style="margin:0;color:${c.onBrand};font-size:22px;font-weight:700;letter-spacing:0.3px;font-family:${fontSerif};">BumpInto</p>
          </td>
        </tr>

        <tr>
          <td style="padding:36px 40px;">
            ${body}
          </td>
        </tr>

        <tr>
          <td style="padding:20px 40px 32px;text-align:center;border-top:1px solid ${c.border};">
            <p style="margin:20px 0 0;font-size:12px;color:${c.textTertiary};line-height:1.5;">
              This email was sent by BumpInto. If you didn't request this, you can safely ignore it.
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;

// ── OTP block (shared between registration + reset templates) ──────────────

const otpBlock = (code: string): string => `
  <div style="text-align:center;margin:28px 0 20px;">
    <div style="display:inline-block;background-color:${c.surfaceAlt};border:1px solid ${c.border};border-radius:14px;padding:18px 28px;">
      <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:32px;font-weight:700;letter-spacing:9px;color:${c.brandLight};">${code}</span>
    </div>
  </div>
  <p style="margin:0;text-align:center;font-size:13px;color:${c.textSecondary};line-height:1.6;">
    This code expires in <strong style="color:${c.textPrimary};">${OTP_TTL_MINUTES} minutes</strong>. Do not share it with anyone.
  </p>`;

const heading = (text: string, color = c.textPrimary): string =>
  `<h2 style="margin:0 0 8px;font-size:22px;color:${color};font-weight:600;font-family:${fontSerif};">${text}</h2>`;

const paragraph = (html: string, color = c.textSecondary): string =>
  `<p style="margin:0 0 4px;font-size:15px;color:${color};line-height:1.6;">${html}</p>`;

const tonalCard = (borderColor: string, bgColor: string, html: string): string => `
  <div style="background-color:${bgColor};border-left:3px solid ${borderColor};border-radius:10px;padding:16px 20px;margin:20px 0 0;">
    ${html}
  </div>`;

// ── Send helpers ───────────────────────────────────────────────────────────

const send = async (to: string, subject: string, html: string): Promise<void> => {
  try {
    await transporter.sendMail({ from: FROM, to, subject, html });
    logger.info(`Email sent → ${to}  subject: "${subject}"`);
  } catch (err) {
    logger.error(`Email failed → ${to}: ${(err as Error).message}`);
    // Never throw — email failure must not break the auth flow
  }
};

// ── Public functions ───────────────────────────────────────────────────────

export const sendRegistrationOTP = async (email: string, code: string): Promise<void> => {
  const html = layout('Verify your email', `
    ${heading('Verify your email')}
    ${paragraph('Use the code below to complete your registration.')}
    ${otpBlock(code)}
  `);

  await send(email, 'Your BumpInto verification code', html);
};

export const sendPasswordResetOTP = async (email: string, firstName: string, code: string): Promise<void> => {
  const html = layout('Reset your password', `
    ${heading('Reset your password')}
    ${paragraph(`Hi <strong style="color:${c.textPrimary};">${firstName}</strong>, use the code below to reset your password.`)}
    ${otpBlock(code)}
    <p style="margin:16px 0 0;font-size:13px;color:${c.textTertiary};line-height:1.6;">
      If you didn't request a password reset, please ignore this email — your account is safe.
    </p>
  `);

  await send(email, 'Reset your BumpInto password', html);
};

export const sendSafetyAlert = async (
  to: string,
  contactName: string,
  userFirstName: string,
  details: { reason: 'sos' | 'checkin_overdue'; locationLabel: string; scheduledAt: string },
): Promise<void> => {
  const { reason, locationLabel, scheduledAt } = details;
  const when = new Date(scheduledAt).toLocaleString();

  const title = reason === 'sos'
    ? `🚨 ${userFirstName} needs help`
    : `⚠️ ${userFirstName} missed a safety check-in`;

  const body = reason === 'sos'
    ? `<strong style="color:${c.textPrimary};">${userFirstName}</strong> just triggered an emergency alert during a date they shared with you as a trusted contact.`
    : `<strong style="color:${c.textPrimary};">${userFirstName}</strong> was scheduled to check in after a date and hasn't yet — this is an automated safety alert.`;

  const html = layout(title, `
    ${heading(title, c.danger)}
    ${paragraph(`Hi ${contactName}, ${body}`)}
    ${tonalCard(c.danger, c.dangerTonal, `
      <p style="margin:0 0 6px;font-size:14px;color:${c.textPrimary};"><strong>Location:</strong> ${locationLabel}</p>
      <p style="margin:0;font-size:14px;color:${c.textPrimary};"><strong>Date scheduled for:</strong> ${when}</p>
    `)}
    <p style="margin:16px 0 0;font-size:14px;color:${c.textTertiary};">
      If you're concerned, please try reaching ${userFirstName} directly.
    </p>
  `);

  await send(to, `${title} — BumpInto Safety Alert`, html);
};

export const sendEventRegistrationConfirmation = async (
  email: string,
  firstName: string,
  details: {
    title: string;
    startsAt: string;
    location: { label: string; city: string };
    status: 'registered' | 'waitlisted';
    waitlistPosition?: number | null;
  },
): Promise<void> => {
  const { title, startsAt, location, status, waitlistPosition } = details;
  const when = new Date(startsAt).toLocaleString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });

  const waitlisted = status === 'waitlisted';
  const heading_ = waitlisted ? `You're on the waitlist! 📋` : `You're in! 🎉`;
  const intro = waitlisted
    ? `Hi <strong style="color:${c.textPrimary};">${firstName}</strong>, this event is currently full, but you're on the waitlist${waitlistPosition ? ` at position <strong style="color:${c.textPrimary};">#${waitlistPosition}</strong>` : ''}. We'll bump you up automatically the moment a spot opens.`
    : `Hi <strong style="color:${c.textPrimary};">${firstName}</strong>, your spot is confirmed for the event below.`;

  const html = layout(heading_, `
    ${heading(heading_, waitlisted ? c.coral : c.brandLight)}
    ${paragraph(intro)}
    ${tonalCard(waitlisted ? c.coral : c.brand, waitlisted ? 'rgba(255, 122, 89, 0.12)' : c.brandTonal, `
      <p style="margin:0 0 6px;font-size:16px;color:${c.textPrimary};font-weight:600;">${title}</p>
      <p style="margin:0 0 4px;font-size:14px;color:${c.textSecondary};">📅 ${when}</p>
      <p style="margin:0;font-size:14px;color:${c.textSecondary};">📍 ${location.label}, ${location.city}</p>
    `)}
    <p style="margin:20px 0 0;font-size:13px;color:${c.textTertiary};">
      You can leave anytime from the event page in the app.
    </p>
  `);

  await send(email, waitlisted ? `You're waitlisted for ${title}` : `You're registered for ${title}`, html);
};

export const sendWelcomeEmail = async (email: string, firstName: string): Promise<void> => {
  const html = layout('Welcome to BumpInto!', `
    ${heading(`Welcome, ${firstName}! 🎉`)}
    ${paragraph('Your account is all set. Start exploring people near you, share your story, and find meaningful connections.')}
    ${tonalCard(c.brand, c.brandTonal, `
      <p style="margin:0;font-size:14px;color:${c.textPrimary};line-height:1.6;">
        💡 <strong>Tip:</strong> Complete your profile and add a voice intro to get 3× more matches.
      </p>
    `)}
    <p style="margin:20px 0 0;font-size:14px;color:${c.textTertiary};">Happy connecting!</p>
  `);

  await send(email, `Welcome to BumpInto, ${firstName}!`, html);
};
