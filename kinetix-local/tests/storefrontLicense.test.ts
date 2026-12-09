import { describe, expect, it } from 'vitest';
import {
  PAYMENT_METHOD_OPTIONS,
  buildStripeCheckoutUrl,
  generateUniqueLicenseKey,
  isValidLicenseKey,
  isValidStripeSessionId,
  resolveStripeSessionUnlock,
} from '../src/utils/storefrontLicense';

describe('storefrontLicense', () => {
  it('generates distinct cryptographic license keys across repeated runs', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i += 1) {
      const key = generateUniqueLicenseKey(seen);
      expect(isValidLicenseKey(key)).toBe(true);
      expect(key).toMatch(/^KTX-LOCAL-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    }
    expect(seen.size).toBe(200);
  });

  it('wires multiple live Stripe checkout payment options with prefilled email', () => {
    expect(PAYMENT_METHOD_OPTIONS.length).toBeGreaterThanOrEqual(7);
    for (const opt of PAYMENT_METHOD_OPTIONS) {
      expect(opt.checkoutUrl).toMatch(/^https:\/\/buy\.stripe\.com\//);
    }
    expect(
      buildStripeCheckoutUrl('https://buy.stripe.com/test_abc', 'editor@studio.com')
    ).toBe('https://buy.stripe.com/test_abc?prefilled_email=editor%40studio.com');
  });

  it('resolves distinct Stripe checkout sessions into unique reusable license keys', () => {
    const sessionStore = new Map<string, string>();
    const issued = new Set<string>();

    expect(isValidStripeSessionId('cs_test_a1B2c3D4e5')).toBe(true);
    expect(isValidStripeSessionId('invalid')).toBe(false);
    expect(resolveStripeSessionUnlock('invalid', sessionStore, issued)).toBeNull();

    const first = resolveStripeSessionUnlock('cs_test_session001', sessionStore, issued);
    const repeat = resolveStripeSessionUnlock('cs_test_session001', sessionStore, issued);
    const second = resolveStripeSessionUnlock('cs_test_session002', sessionStore, issued);

    expect(first).toBeTruthy();
    expect(repeat).toBe(first);
    expect(second).toBeTruthy();
    expect(second).not.toBe(first);
  });
});
