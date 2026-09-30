// Content of the one-time code email. Plain English, no marketing.
export const OTP_LENGTH = 6;
export const OTP_TTL_SECONDS = 10 * 60;
export const OTP_ALLOWED_ATTEMPTS = 3;

export function otpEmail(code: string): { subject: string; text: string; html: string } {
  const minutes = OTP_TTL_SECONDS / 60;
  const valid = `It is valid for ${minutes} minutes.`;
  const ignore = "If you did not ask for it, you can ignore this email.";
  return {
    subject: "Your Veidi code",
    text: `Your Veidi code is ${code}\n\n${valid}\n${ignore}\n`,
    html: `<p>Your Veidi code is <strong>${code}</strong></p><p>${valid}<br>${ignore}</p>`,
  };
}
