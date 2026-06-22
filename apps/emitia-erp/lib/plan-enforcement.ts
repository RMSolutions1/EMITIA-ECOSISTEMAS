export interface PlanLimitDefinition {
  maxUsers: number;
  maxPOS: number;
  maxBranches: number;
  maxInvoicesPerMonth: number;
  aiEnabled: boolean;
  accountingEnabled: boolean;
  mercadopagoEnabled: boolean;
}

export const PLAN_LIMITS: Record<string, PlanLimitDefinition> = {
  free: {
    maxUsers: 1,
    maxPOS: 1,
    maxBranches: 1,
    maxInvoicesPerMonth: 100,
    aiEnabled: false,
    accountingEnabled: false,
    mercadopagoEnabled: false,
  },
  gestion: {
    maxUsers: 3,
    maxPOS: 2,
    maxBranches: 2,
    maxInvoicesPerMonth: 500,
    aiEnabled: true,
    accountingEnabled: true,
    mercadopagoEnabled: true,
  },
  empresa: {
    maxUsers: 10,
    maxPOS: 5,
    maxBranches: 5,
    maxInvoicesPerMonth: 2000,
    aiEnabled: true,
    accountingEnabled: true,
    mercadopagoEnabled: true,
  },
  business: {
    maxUsers: 25,
    maxPOS: 10,
    maxBranches: 10,
    maxInvoicesPerMonth: 10000,
    aiEnabled: true,
    accountingEnabled: true,
    mercadopagoEnabled: true,
  },
  enterprise: {
    maxUsers: 999,
    maxPOS: 999,
    maxBranches: 999,
    maxInvoicesPerMonth: 999999,
    aiEnabled: true,
    accountingEnabled: true,
    mercadopagoEnabled: true,
  },
};

export type PlanLimitResource =
  | 'users'
  | 'pos'
  | 'branches'
  | 'invoices'
  | 'ai'
  | 'accounting'
  | 'mercadopago';

export interface PlanLimitCheck {
  allowed: boolean;
  plan: string;
  limit?: number;
  current?: number;
  message?: string;
}

export async function checkPlanLimit(
  plan: string,
  resource: PlanLimitResource,
  currentCount = 0,
): Promise<PlanLimitCheck> {
  const limits = PLAN_LIMITS[plan] || PLAN_LIMITS.free;

  switch (resource) {
    case 'users':
      return currentCount < limits.maxUsers
        ? { allowed: true, plan, limit: limits.maxUsers, current: currentCount }
        : {
            allowed: false,
            plan,
            limit: limits.maxUsers,
            current: currentCount,
            message: `Tu plan ${plan} permite hasta ${limits.maxUsers} usuario(s).`,
          };
    case 'pos':
      return currentCount < limits.maxPOS
        ? { allowed: true, plan, limit: limits.maxPOS, current: currentCount }
        : {
            allowed: false,
            plan,
            limit: limits.maxPOS,
            current: currentCount,
            message: `Tu plan ${plan} permite hasta ${limits.maxPOS} punto(s) de venta.`,
          };
    case 'branches':
      return currentCount < limits.maxBranches
        ? { allowed: true, plan, limit: limits.maxBranches, current: currentCount }
        : {
            allowed: false,
            plan,
            limit: limits.maxBranches,
            current: currentCount,
            message: `Tu plan ${plan} permite hasta ${limits.maxBranches} sucursal(es).`,
          };
    case 'invoices':
      return currentCount < limits.maxInvoicesPerMonth
        ? { allowed: true, plan, limit: limits.maxInvoicesPerMonth, current: currentCount }
        : {
            allowed: false,
            plan,
            limit: limits.maxInvoicesPerMonth,
            current: currentCount,
            message: `Alcanzaste el límite mensual de ${limits.maxInvoicesPerMonth} comprobantes.`,
          };
    case 'ai':
      return limits.aiEnabled
        ? { allowed: true, plan }
        : { allowed: false, plan, message: 'Contador IA no incluido en tu plan actual.' };
    case 'accounting':
      return limits.accountingEnabled
        ? { allowed: true, plan }
        : { allowed: false, plan, message: 'Contabilidad no incluida en tu plan actual.' };
    case 'mercadopago':
      return limits.mercadopagoEnabled
        ? { allowed: true, plan }
        : { allowed: false, plan, message: 'MercadoPago no incluido en tu plan actual.' };
    default:
      return { allowed: true, plan };
  }
}
