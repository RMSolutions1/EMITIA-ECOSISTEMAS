import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { createAuditLog } from '@/lib/audit-log';
import { PERMISSIONS } from '@/lib/rbac';
import { assertTenantAccess, withTenant } from '@/lib/middleware-api';

export const dynamic = 'force-dynamic';

export const GET = withTenant(
  async (_req, ctx, params) => {
    try {
      const prospect = await prisma.prospect.findUnique({
        where: { id: params.id },
        include: {
          pipelineStage: true,
          assignedUser: { select: { id: true, name: true, email: true } },
          convertedCustomer: true,
          activities: { orderBy: { createdAt: 'desc' }, take: 20 },
        },
      });

      if (!prospect) {
        return NextResponse.json({ error: 'Prospecto no encontrado' }, { status: 404 });
      }

      const denied = await assertTenantAccess(ctx, prospect.companyId);
      if (denied) return denied;

      return NextResponse.json(prospect);
    } catch (error) {
      console.error('Error prospect GET:', error);
      return NextResponse.json({ error: 'Error al obtener prospecto' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.CUSTOMERS_VIEW },
);

export const PUT = withTenant(
  async (req, ctx, params) => {
    try {
      const existing = await prisma.prospect.findUnique({ where: { id: params.id } });
      if (!existing) {
        return NextResponse.json({ error: 'Prospecto no encontrado' }, { status: 404 });
      }

      const denied = await assertTenantAccess(ctx, existing.companyId);
      if (denied) return denied;

      const body = await req.json();
      const {
        name,
        email,
        phone,
        document,
        source,
        status,
        pipelineStageId,
        assignedUserId,
        estimatedValue,
        notes,
        convertedCustomerId,
      } = body;

      const prospect = await prisma.prospect.update({
        where: { id: params.id },
        data: {
          name: name?.trim() ?? existing.name,
          email: email ?? existing.email,
          phone: phone ?? existing.phone,
          document: document ?? existing.document,
          source: source ?? existing.source,
          status: status ?? existing.status,
          pipelineStageId: pipelineStageId ?? existing.pipelineStageId,
          assignedUserId: assignedUserId ?? existing.assignedUserId,
          estimatedValue: estimatedValue != null ? Number(estimatedValue) : existing.estimatedValue,
          notes: notes ?? existing.notes,
          convertedCustomerId: convertedCustomerId ?? existing.convertedCustomerId,
        },
        include: {
          pipelineStage: true,
          assignedUser: { select: { id: true, name: true, email: true } },
        },
      });

      await createAuditLog({
        companyId: existing.companyId,
        userId: ctx.user.id,
        action: 'update',
        entity: 'prospect',
        entityId: prospect.id,
        oldData: existing,
        newData: prospect,
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });

      return NextResponse.json(prospect);
    } catch (error) {
      console.error('Error prospect PUT:', error);
      return NextResponse.json({ error: 'Error al actualizar prospecto' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.CUSTOMERS_MANAGE },
);

export const DELETE = withTenant(
  async (_req, ctx, params) => {
    try {
      const existing = await prisma.prospect.findUnique({ where: { id: params.id } });
      if (!existing) {
        return NextResponse.json({ error: 'Prospecto no encontrado' }, { status: 404 });
      }

      const denied = await assertTenantAccess(ctx, existing.companyId);
      if (denied) return denied;

      await prisma.prospect.delete({ where: { id: params.id } });

      await createAuditLog({
        companyId: existing.companyId,
        userId: ctx.user.id,
        action: 'delete',
        entity: 'prospect',
        entityId: params.id,
        oldData: existing,
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });

      return NextResponse.json({ message: 'Prospecto eliminado' });
    } catch (error) {
      console.error('Error prospect DELETE:', error);
      return NextResponse.json({ error: 'Error al eliminar prospecto' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.CUSTOMERS_MANAGE },
);
