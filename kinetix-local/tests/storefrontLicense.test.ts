import { describe, expect, it } from 'vitest';
import {
  PAYMENT_METHOD_OPTIONS,
  generateUniqueLicenseKey,
  isValidLicenseKey,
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

  it('exposes multiple checkout payment methods', () => {
    expect(PAYMENT_METHOD_OPTIONS.length).toBeGreaterThanOrEqual(6);
    expect(PAYMENT_METHOD_OPTIONS.map((m) => m.id)).toContain('upi');
    expect(PAYMENT_METHOD_OPTIONS.map((m) => m.id)).toContain('paypal');
  });
});
