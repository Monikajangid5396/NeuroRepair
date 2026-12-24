export interface SensitiveFinding {
  kind: 'api_key' | 'private_key' | 'jwt_token' | 'otp_pin' | 'password_literal' | 'payment_card' | 'national_id';
  label: string;
  maskedSample: string;
  advice: string;
}

const PATTERNS: Array<{
  kind: SensitiveFinding['kind'];
  label: string;
  regex: RegExp;
  advice: string;
}> = [
  {
    kind: 'private_key',
    label: 'Private cryptographic key',
    regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    advice: 'Remove private keys before sharing. Rotate the key if it was ever exposed.',
  },
  {
    kind: 'api_key',
    label: 'API key or access token',
    regex: /\b(sk-[a-zA-Z0-9_-]{16,}|ghp_[a-zA-Z0-9]{20,}|AIza[0-9A-Za-z_-]{20,}|AKIA[0-9A-Z]{16})\b/,
    advice: 'Replace API keys with placeholders like YOUR_API_KEY before sending.',
  },
  {
    kind: 'jwt_token',
    label: 'Signed access token (JWT)',
    regex: /\beyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}\b/,
    advice: 'Mask bearer tokens and session JWTs before asking for help.',
  },
  {
    kind: 'password_literal',
    label: 'Possible password assignment',
    regex: /\b(password|passwd|pwd|client_secret)\s*[:=]\s*['"]?[^\s'"]{6,}['"]?/i,
    advice: 'Never share real passwords or secrets in chat messages.',
  },
  {
    kind: 'otp_pin',
    label: 'Possible OTP, ATM PIN, or CVV',
    regex: /\b(otp|cvv|atm\s*pin)\s*[:=]?\s*\d{3,6}\b/i,
    advice: 'Never upload OTPs, CVVs, or banking PINs.',
  },
  {
    kind: 'payment_card',
    label: 'Possible payment card number',
    regex: /\b(?:\d[ -]*?){13,16}\b/,
    advice: 'Avoid sharing card or banking numbers in messages or files.',
  },
];

export function maskSecretValue(raw: string): string {
  const cleaned = raw.trim();
  if (cleaned.length <= 6) return '••••••';
  return `${cleaned.slice(0, 3)}••••${cleaned.slice(-3)}`;
}

/**
 * Best-effort client-side warning scanner (UX helper only).
 * Actual DLP, redaction, and security enforcement must run on the backend.
 */
export function scanSensitiveText(input: string): SensitiveFinding[] {
  if (!input || !input.trim()) return [];
  const findings: SensitiveFinding[] = [];
  for (const rule of PATTERNS) {
    const match = input.match(rule.regex);
    if (match) {
      findings.push({
        kind: rule.kind,
        label: rule.label,
        maskedSample: maskSecretValue(match[0]),
        advice: rule.advice,
      });
    }
  }
  return findings;
}

export function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function redactSensitiveText(input: string): string {
  let output = input;
  for (const rule of PATTERNS) {
    output = output.replace(new RegExp(rule.regex.source, rule.regex.flags.includes('g') ? rule.regex.flags : `${rule.regex.flags}g`), '[REDACTED]');
  }
  return output;
}
