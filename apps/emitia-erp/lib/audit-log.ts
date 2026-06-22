import prisma from '@/lib/db';

export interface AuditLogInput {
  companyId?: string | null;
  userId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  oldData?: unknown;
  newData?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function createAuditLog(input: AuditLogInput) {
  return prisma.auditLog.create({
    data: {
      companyId: input.companyId || null,
      userId: input.userId || null,
      action: input.action,
      entity: input.entity,
      entityId: input.entityId || null,
      oldData: input.oldData as object | undefined,
      newData: input.newData as object | undefined,
      ipAddress: input.ipAddress || null,
      userAgent: input.userAgent || null,
    },
  });
}
