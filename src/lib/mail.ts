const API = 'https://api.brevo.com/v3/smtp/email';

export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  const key = process.env.BREVO_API_KEY;
  if (!key) return false;
  try {
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sender: { email: process.env.MAIL_SENDER ?? 'ahmedbecetti41@gmail.com', name: 'GameVerse' },
        to: [{ email: to }],
        subject,
        textContent: text
      }),
      cache: 'no-store'
    });
    return res.status === 201;
  } catch {
    return false;
  }
}

export const otpBody = (code: string) =>
  `Your GameVerse admin verification code is: ${code}\n\nIt expires in 10 minutes. If you did not request it, ignore this email.\n\n— GameVerse`;

/* Brevo transactional SMS — same account/key as the email OTP flow. */
export async function sendSms(to: string, text: string): Promise<boolean> {
  const key = process.env.BREVO_API_KEY;
  if (!key) return false;
  try {
    const res = await fetch('https://api.brevo.com/v3/transactionalSMS/sms', {
      method: 'POST',
      headers: { 'api-key': key, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: process.env.SMS_SENDER ?? 'GameVerse', recipient: to, content: text }),
      cache: 'no-store'
    });
    return res.status === 201 || res.status === 200;
  } catch {
    return false;
  }
}

export const smsOtpBody = (code: string) =>
  `GameVerse verification code: ${code} — expires in 10 minutes. If you did not request it, ignore this message.`;
