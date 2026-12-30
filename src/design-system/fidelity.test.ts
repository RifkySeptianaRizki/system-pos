import { describe, it, expect } from 'vitest';
import {
  FIDELITY_MODES,
  parseFidelity,
  resolveInitialFidelity,
} from './fidelity';
import {
  CAKEPIN_TAGLINE,
  DEFAULT_TENANT_BRANCHES,
  resolveActiveBranch,
  buildLocalBackupPayload,
} from '../utils/tenantConfig';

describe('Cakepin 3-Mode Design Fidelity Switcher', () => {
  it('supports exactly lowfi, midfi, and hifi modes', () => {
    expect(FIDELITY_MODES).toEqual(['lowfi', 'midfi', 'hifi']);
  });

  it('parses valid fidelity strings case-insensitively and rejects invalid ones', () => {
    expect(parseFidelity('lowfi')).toBe('lowfi');
    expect(parseFidelity(' MIDFI ')).toBe('midfi');
    expect(parseFidelity('HiFi')).toBe('hifi');
    expect(parseFidelity('wireframe')).toBeNull();
    expect(parseFidelity('')).toBeNull();
    expect(parseFidelity(null)).toBeNull();
  });

  it('prioritizes query parameter over stored preference and defaults to hifi', () => {
    expect(resolveInitialFidelity('?fidelity=lowfi', 'midfi')).toBe('lowfi');
    expect(resolveInitialFidelity('?tab=pos&fidelity=midfi', 'hifi')).toBe('midfi');
    expect(resolveInitialFidelity('', 'lowfi')).toBe('lowfi');
    expect(resolveInitialFidelity('?fidelity=invalid', 'midfi')).toBe('midfi');
    expect(resolveInitialFidelity('', null)).toBe('hifi');
  });
});

describe('Cakepin Multi-Branch Tenant & License Config', () => {
  it('exposes Cakepin brand tagline and PRD license/subscription pricing per branch', () => {
    expect(CAKEPIN_TAGLINE).toBe('Kasir buat yang bikin orang cakep.');
    expect(DEFAULT_TENANT_BRANCHES.length).toBeGreaterThanOrEqual(2);
    for (const branch of DEFAULT_TENANT_BRANCHES) {
      expect(branch.name).toContain('Cakepin Barbershop');
      expect(branch.cashierLicense.priceLabel).toBe('Rp 1.500.000');
      expect(branch.ownerPackage.priceLabel).toBe('Rp 600.000/tahun');
      expect(branch.ownerPackage.cloudRetentionDays).toBe(90);
    }
  });

  it('resolves branch by tenant_id and builds valid local backup payload', () => {
    const dago = resolveActiveBranch('tenant-bdg-dago');
    expect(dago.shortName).toBe('Dago');
    const fallback = resolveActiveBranch('all');
    expect(fallback.id).toBe(DEFAULT_TENANT_BRANCHES[0].id);

    const payload = buildLocalBackupPayload(dago, 2);
    expect(payload.format).toBe('cakepin-local-db-backup-v1');
    expect(payload.tenant_id).toBe('tenant-bdg-dago');
    expect(payload.pending_sync_count).toBe(2);
  });
});
