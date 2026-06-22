import prisma from '@/lib/db';

export const PERMISSIONS = {
  DASHBOARD_VIEW: 'dashboard.view',
  INVOICES_VIEW: 'invoices.view',
  INVOICES_CREATE: 'invoices.create',
  INVOICES_DELETE: 'invoices.delete',
  CUSTOMERS_VIEW: 'customers.view',
  CUSTOMERS_MANAGE: 'customers.manage',
  PRODUCTS_VIEW: 'products.view',
  PRODUCTS_MANAGE: 'products.manage',
  INVENTORY_VIEW: 'inventory.view',
  INVENTORY_MANAGE: 'inventory.manage',
  ACCOUNTING_VIEW: 'accounting.view',
  ACCOUNTING_MANAGE: 'accounting.manage',
  POS_USE: 'pos.use',
  REPORTS_VIEW: 'reports.view',
  SETTINGS_MANAGE: 'settings.manage',
  USERS_MANAGE: 'users.manage',
  ADMIN_ACCESS: 'admin.access',
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const ROLE_DEFAULTS: Record<string, PermissionCode[]> = {
  superadmin: Object.values(PERMISSIONS),
  company_admin: Object.values(PERMISSIONS).filter((p) => p !== PERMISSIONS.ADMIN_ACCESS),
  accountant: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.INVOICES_VIEW,
    PERMISSIONS.INVOICES_CREATE,
    PERMISSIONS.CUSTOMERS_VIEW,
    PERMISSIONS.ACCOUNTING_VIEW,
    PERMISSIONS.ACCOUNTING_MANAGE,
    PERMISSIONS.REPORTS_VIEW,
  ],
  seller: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.INVOICES_VIEW,
    PERMISSIONS.INVOICES_CREATE,
    PERMISSIONS.CUSTOMERS_VIEW,
    PERMISSIONS.PRODUCTS_VIEW,
    PERMISSIONS.POS_USE,
  ],
  user: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.INVOICES_VIEW,
    PERMISSIONS.CUSTOMERS_VIEW,
    PERMISSIONS.PRODUCTS_VIEW,
  ],
};

export async function hasPermission(
  role: string,
  permission: PermissionCode,
  companyId?: string | null,
): Promise<boolean> {
  if (role === 'superadmin') return true;

  const dbPermission = await prisma.permission.findUnique({ where: { code: permission } });
  if (dbPermission) {
    const override = await prisma.rolePermission.findFirst({
      where: {
        role,
        permissionId: dbPermission.id,
        OR: [{ companyId: companyId || null }, { companyId: null }],
      },
      orderBy: { companyId: 'desc' },
    });
    if (override) return override.granted;
  }

  return (ROLE_DEFAULTS[role] || ROLE_DEFAULTS.user).includes(permission);
}

export async function checkPermission(
  role: string,
  permission: PermissionCode,
  companyId?: string | null,
): Promise<{ allowed: boolean; reason?: string }> {
  const allowed = await hasPermission(role, permission, companyId);
  return allowed
    ? { allowed: true }
    : { allowed: false, reason: `Permiso requerido: ${permission}` };
}
