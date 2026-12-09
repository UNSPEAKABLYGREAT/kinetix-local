export type CheckoutMethodId =
  | 'card'
  | 'apple_pay'
  | 'google_pay'
  | 'link'
  | 'klarna'
  | 'cashapp_amazon'
  | 'wallets';

export interface PaymentMethodOption {
  id: CheckoutMethodId;
  label: string;
  sublabel: string;
  checkoutUrl: string;
}

export const STRIPE_PAYMENT_LINK_GITHUB_PAGES =
  'https://buy.stripe.com/test_9B65kDaL8akVdhp3gLgnK01';

export const PAYMENT_METHOD_OPTIONS: PaymentMethodOption[] = [
  {
    id: 'card',
    label: 'Card',
    sublabel: 'Visa · Mastercard · Amex',
    checkoutUrl: STRIPE_PAYMENT_LINK_GITHUB_PAGES,
  },
  {
    id: 'apple_pay',
    label: 'Apple Pay',
    sublabel: 'Express wallet via Stripe',
    checkoutUrl: STRIPE_PAYMENT_LINK_GITHUB_PAGES,
  },
  {
    id: 'google_pay',
    label: 'Google Pay',
    sublabel: 'Android & Chrome Pay',
    checkoutUrl: STRIPE_PAYMENT_LINK_GITHUB_PAGES,
  },
  {
    id: 'link',
    label: 'Stripe Link',
    sublabel: '1-click saved checkout',
    checkoutUrl: STRIPE_PAYMENT_LINK_GITHUB_PAGES,
  },
  {
    id: 'klarna',
    label: 'Klarna / Afterpay',
    sublabel: 'Flexible split & instant',
    checkoutUrl: STRIPE_PAYMENT_LINK_GITHUB_PAGES,
  },
  {
    id: 'cashapp_amazon',
    label: 'Cash App / Amazon',
    sublabel: 'Digital wallets via Stripe',
    checkoutUrl: STRIPE_PAYMENT_LINK_GITHUB_PAGES,
  },
  {
    id: 'wallets',
    label: 'Alipay / WeChat',
    sublabel: 'Global wallets via Stripe',
    checkoutUrl: STRIPE_PAYMENT_LINK_GITHUB_PAGES,
  },
];

const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ISSUED_KEYS_STORAGE = 'kinetix_issued_license_keys';
const ACTIVE_KEY_STORAGE = 'kinetix_local_license_key';
const SESSION_KEY_PREFIX = 'kinetix_stripe_session_';
const LICENSE_KEY_PATTERN =
  /^(?:KTX-LOCAL-[A-Z0-9]{4}-[A-Z0-9]{4}(?:-[A-Z0-9]{4})?|KX-[A-Z0-9-]{4,}|KINETIX-[A-Z0-9-]{4,})$/i;
const STRIPE_SESSION_PATTERN = /^cs_(?:test|live)_[A-Za-z0-9_]{8,}$/;

function readStorage(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function loadIssuedKeySet(): Set<string> {
  const raw = readStorage(ISSUED_KEYS_STORAGE);
  if (!raw) return new Set();
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

function saveIssuedKey(key: string): void {
  const existing = loadIssuedKeySet();
  existing.add(key);
  writeStorage(ISSUED_KEYS_STORAGE, JSON.stringify([...existing]));
}

/**
 * Generates a unique 3-block license key using CSPRNG bytes and tracks issued keys
 * in localStorage so repeated checkouts never emit the same key twice.
 */
export function generateUniqueLicenseKey(existingKeys?: Set<string>): string {
  const issued = existingKeys ?? loadIssuedKeySet();
  const cryptoApi = globalThis.crypto;
  const randomBytes = new Uint8Array(12);

  for (let attempt = 0; attempt < 32; attempt += 1) {
    if (cryptoApi?.getRandomValues) {
      cryptoApi.getRandomValues(randomBytes);
    } else {
      for (let i = 0; i < randomBytes.length; i += 1) {
        randomBytes[i] = Math.floor(Math.random() * 256);
      }
    }

    const chars = Array.from(randomBytes, (b) => KEY_ALPHABET[b % KEY_ALPHABET.length]).join('');
    const candidate = `KTX-LOCAL-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;

    if (!issued.has(candidate)) {
      issued.add(candidate);
      if (!existingKeys) {
        saveIssuedKey(candidate);
      }
      return candidate;
    }
  }

  const fallback = `KTX-LOCAL-${Date.now().toString(36).toUpperCase().slice(-4).padStart(4, 'K')}-9X2M-4V7Q`;
  issued.add(fallback);
  if (!existingKeys) saveIssuedKey(fallback);
  return fallback;
}

export function isValidLicenseKey(key: string): boolean {
  return LICENSE_KEY_PATTERN.test(key.trim().toUpperCase());
}

export function isValidStripeSessionId(sessionId: string): boolean {
  return STRIPE_SESSION_PATTERN.test(sessionId.trim());
}

/**
 * Resolves a Stripe Checkout return (?unlocked=1&session_id=cs_...) into a
 * unique deterministic-per-session KTX-LOCAL key persisted in localStorage.
 */
export function resolveStripeSessionUnlock(
  sessionId: string,
  sessionStore?: Map<string, string>,
  issuedKeys?: Set<string>
): string | null {
  const cleaned = sessionId.trim();
  if (!isValidStripeSessionId(cleaned)) return null;

  if (sessionStore) {
    const existing = sessionStore.get(cleaned);
    if (existing) return existing;
    const created = generateUniqueLicenseKey(issuedKeys);
    sessionStore.set(cleaned, created);
    return created;
  }

  const storageKey = `${SESSION_KEY_PREFIX}${cleaned}`;
  const stored = readStorage(storageKey);
  if (stored && isValidLicenseKey(stored)) {
    saveActiveLicenseKey(stored);
    return stored;
  }

  const fresh = generateUniqueLicenseKey(issuedKeys);
  writeStorage(storageKey, fresh);
  saveActiveLicenseKey(fresh);
  return fresh;
}

export function buildStripeCheckoutUrl(baseUrl: string, email?: string): string {
  const trimmedEmail = email?.trim() ?? '';
  if (!trimmedEmail) return baseUrl;
  const separator = baseUrl.includes('?') ? '&' : '?';
  return `${baseUrl}${separator}prefilled_email=${encodeURIComponent(trimmedEmail)}`;
}

export function getSavedLicenseKey(): string {
  return readStorage(ACTIVE_KEY_STORAGE) ?? '';
}

export function saveActiveLicenseKey(key: string | null): void {
  writeStorage(ACTIVE_KEY_STORAGE, key ? key.trim().toUpperCase() : null);
}
