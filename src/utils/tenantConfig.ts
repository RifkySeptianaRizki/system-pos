// Cakepin Multi-Branch Tenant, License, Plafon Diskon & Local Backup Utilities
// Aligned with PRD POS Barbershop MVP (Hybrid - karya Padepokan 79, Bandung)

export interface TenantBranch {
  id: string;
  name: string;
  shortName: string;
  address: string;
  phone: string;
  instagram: string;
  deviceId: string;
  cashierLicense: {
    status: 'Aktif';
    priceLabel: string;
    billingNote: string;
  };
  ownerPackage: {
    status: 'Aktif' | 'Akan Berakhir' | 'Nonaktif';
    priceLabel: string;
    expiresAt: string;
    cloudRetentionDays: number;
  };
}

export const CAKEPIN_TAGLINE = 'Kasir buat yang bikin orang cakep.';
export const CAKEPIN_MAKER = 'Padepokan 79, Bandung';

export const DEFAULT_TENANT_BRANCHES: TenantBranch[] = [
  {
    id: 'tenant-bdg-pusat',
    name: 'Cakepin Barbershop - Bandung Pusat',
    shortName: 'Bandung Pusat',
    address: 'Jl. Diponegoro No. 79, Citarum, Bandung Wetan, Kota Bandung 40115',
    phone: '0812-2079-7901',
    instagram: '@cakepin.barbershop',
    deviceId: 'CKPN-TAB-BDG01',
    cashierLicense: {
      status: 'Aktif',
      priceLabel: 'Rp 1.500.000',
      billingNote: 'Sekali bayar · Permanen 1 perangkat',
    },
    ownerPackage: {
      status: 'Aktif',
      priceLabel: 'Rp 600.000/tahun',
      expiresAt: '30 Des 2027',
      cloudRetentionDays: 90,
    },
  },
  {
    id: 'tenant-bdg-dago',
    name: 'Cakepin Barbershop - Dago',
    shortName: 'Dago',
    address: 'Jl. Ir. H. Juanda No. 112, Lebakgede, Coblong, Kota Bandung 40132',
    phone: '0812-2079-7902',
    instagram: '@cakepin.barbershop',
    deviceId: 'CKPN-TAB-BDG02',
    cashierLicense: {
      status: 'Aktif',
      priceLabel: 'Rp 1.500.000',
      billingNote: 'Sekali bayar · Permanen 1 perangkat',
    },
    ownerPackage: {
      status: 'Aktif',
      priceLabel: 'Rp 600.000/tahun',
      expiresAt: '15 Nov 2027',
      cloudRetentionDays: 90,
    },
  },
];

export const TENANT_STORAGE_KEY = 'cakepin_selected_tenant_id';
export const DISCOUNT_CEILING_STORAGE_KEY = 'cakepin_cashier_discount_limit';
export const DEFAULT_CASHIER_DISCOUNT_LIMIT = 25000;
export const OWNER_OVERRIDE_PIN_STORAGE_KEY = 'cakepin_owner_override_pin';
export const DEFAULT_OWNER_OVERRIDE_PIN = '797979';

export function getStoredTenantId(): string {
  try {
    return localStorage.getItem(TENANT_STORAGE_KEY) || 'all';
  } catch {
    return 'all';
  }
}

export function setStoredTenantId(tenantId: string): void {
  try {
    localStorage.setItem(TENANT_STORAGE_KEY, tenantId);
  } catch {
    // ignore storage errors
  }
}

export function resolveActiveBranch(tenantId: string): TenantBranch {
  return (
    DEFAULT_TENANT_BRANCHES.find((b) => b.id === tenantId) ||
    DEFAULT_TENANT_BRANCHES[0]
  );
}

export function getCashierDiscountLimit(): number {
  try {
    const raw = localStorage.getItem(DISCOUNT_CEILING_STORAGE_KEY);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= 0) return parsed;
    }
  } catch {
    // ignore
  }
  return DEFAULT_CASHIER_DISCOUNT_LIMIT;
}

export function setCashierDiscountLimit(limit: number): void {
  try {
    localStorage.setItem(
      DISCOUNT_CEILING_STORAGE_KEY,
      String(Math.max(0, Math.round(limit)))
    );
  } catch {
    // ignore
  }
}

export function getOwnerOverridePin(): string {
  try {
    return localStorage.getItem(OWNER_OVERRIDE_PIN_STORAGE_KEY) || DEFAULT_OWNER_OVERRIDE_PIN;
  } catch {
    return DEFAULT_OWNER_OVERRIDE_PIN;
  }
}

export function buildLocalBackupPayload(branch: TenantBranch, pendingSyncCount: number) {
  const localKeys: Record<string, string | null> = {};
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('cakepin_') || k.startsWith('fenina_') || k.startsWith('fsrms_'))) {
        localKeys[k] = localStorage.getItem(k);
      }
    }
  } catch {
    // ignore storage access issues
  }

  return {
    format: 'cakepin-local-db-backup-v1',
    exported_at: new Date().toISOString(),
    tenant_id: branch.id,
    branch_name: branch.name,
    device_id: branch.deviceId,
    pending_sync_count: pendingSyncCount,
    pdp_compliance: 'UU PDP Ready (Consent & Anonymization Metadata)',
    storage_snapshot: localKeys,
  };
}
