/**
 * Local-only referral code stub.
 *
 * Generates a stable 6-character code from the player's persistent installId
 * (also stored in localStorage). Lets the player paste a friend's code and
 * accumulate "rumored network" credit locally.
 *
 * IMPORTANT — this is intentionally a CLIENT-ONLY stub. Verifying that a
 * friend actually played 100 hours or paid $10 USD requires real account
 * infrastructure (Clerk auth + Stripe + a backend referral table) which
 * Relic Rush does not currently have. The UI is honest about that.
 */

const LS_INSTALL_ID = "relic-rush-install-id";
const LS_FRIEND_CODE = "relic-rush-friend-code";       // code we entered
const LS_NETWORK     = "relic-rush-referral-network";  // who entered ours (mock)

const CODE_ALPHABET = "BCDFGHJKLMNPQRSTVWXYZ23456789"; // no vowels, no 0/1
const CODE_LEN = 6;

function getOrCreateInstallId(): string {
  try {
    let id = localStorage.getItem(LS_INSTALL_ID);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(LS_INSTALL_ID, id);
    }
    return id;
  } catch {
    return "anon";
  }
}

function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Stable per-install referral code. Same across sessions on this device. */
export function getMyReferralCode(): string {
  const seed = hash32(getOrCreateInstallId());
  let n = seed;
  let out = "";
  for (let i = 0; i < CODE_LEN; i++) {
    out += CODE_ALPHABET[n % CODE_ALPHABET.length];
    n = Math.floor(n / CODE_ALPHABET.length) ^ ((seed >> i) & 0xff);
  }
  return out;
}

export function loadFriendCode(): string | null {
  try { return localStorage.getItem(LS_FRIEND_CODE); } catch { return null; }
}

export function saveFriendCode(code: string | null): void {
  try {
    if (code) localStorage.setItem(LS_FRIEND_CODE, code);
    else      localStorage.removeItem(LS_FRIEND_CODE);
  } catch { /* ignore */ }
}

export interface NetworkEntry {
  /** Friend's referral code (uppercase). */
  code: string;
  /** UNIX-ms timestamp the entry was added. */
  addedAt: number;
}

export function loadReferralNetwork(): NetworkEntry[] {
  try {
    const raw = localStorage.getItem(LS_NETWORK);
    if (!raw) return [];
    const p = JSON.parse(raw);
    if (Array.isArray(p)) {
      return p
        .map((e) => ({ code: String(e?.code ?? ""), addedAt: Number(e?.addedAt) || 0 }))
        .filter((e) => /^[A-Z0-9]{4,12}$/.test(e.code));
    }
  } catch { /* ignore */ }
  return [];
}

export function saveReferralNetwork(net: NetworkEntry[]): void {
  try { localStorage.setItem(LS_NETWORK, JSON.stringify(net)); } catch { /* ignore */ }
}

/** Validate user-entered referral code shape (case-insensitive). */
export function normalizeCode(raw: string): string | null {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (cleaned.length < 4 || cleaned.length > 12) return null;
  return cleaned;
}
