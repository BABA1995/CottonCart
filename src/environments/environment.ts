// The default configuration is intentionally offline. Only the production
// Angular configuration replaces this file.
export const environment = {
  production: false,
  firebase: {
    projectId: 'demo-cottoncart',
    apiKey: 'demo-cottoncart-local-only',
    appId: '1:123456789:web:abc123',
    authDomain: 'localhost',
    storageBucket: 'demo-cottoncart.appspot.com'
  }
};

// This file is replaced for production builds. Never log or persist emulator codes.
export async function localOtp(phoneNumber: string, verificationId: string): Promise<string> {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return '';
  const response = await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-cottoncart/verificationCodes', {
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(3000)
  });
  if (!response.ok) return '';
  const { verificationCodes } = await response.json() as {
    verificationCodes: {phoneNumber: string; sessionInfo: string; code: string}[];
  };
  const match = verificationCodes.find(entry =>
    entry.phoneNumber === phoneNumber && entry.sessionInfo === verificationId);
  return match && /^\d{6}$/.test(match.code) ? match.code : '';
}
