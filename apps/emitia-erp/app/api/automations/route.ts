import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { createAuditLog } from '@/lib/audit-log';
import { PERMISSIONS } from '@/lib/rbac';
import { assertTenantAccess, withTenant } from '@/lib/middleware-api';

export const dynamic = 'force-dynamic';

export const GET = withTenant(
  async (req, ctx, _params) => {
    try {
      if (!ctx.companyId && !ctx.isSuperadmin) {
        return NextResponse.json({ error: 'Sin empresa' }, { status: 403 });
      }

      const { searchParams } = new URL(req.url);
      const activeOnly = searchParams.get('active') !== 'false';

      const rules = await prisma.automationRule.findMany({
        where: {
          companyId: ctx.companyId || undefined,
          ...(activeOnly ? { isActive: true } : {}),
        },
        orderBy: { updatedAt: 'desc' },
      });

      return NextResponse.json(rules);
    } catch (error) {
      console.error('Error automations GET:', error);
      return NextResponse.json({ error: 'Error al obtener automatizaciones' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.SETTINGS_MANAGE },
);

export const POST = withTenant(
  async (req, ctx, _params) => {
    try {
      if (!ctx.companyId) {
        return NextResponse.json({ error: 'Sin empresa' }, { status: 403 });
      }

      const body = await req.json();
      const { name, trigger, conditions, actions, isActive } = body;

      if (!name?.trim() || !trigger) {
        return NextResponse.json({ error: 'name y trigger requeridos' }, { status: 400 });
      }

      const rule = await prisma.automationRule.create({
        data: {
          companyId: ctx.companyId,
          name: name.trim(),
          trigger,
          conditions: conditions ?? {},
          actions: actions ?? {},
          isActive: isActive !== false,
        },
      });

      await createAuditLog({
        companyId: ctx.companyId,
        userId: ctx.user.id,
        action: 'create',
        entity: 'automation_rule',
        entityId: rule.id,
        newData: rule,
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });

      return NextResponse.json(rule, { status: 201 });
    } catch (error) {
      console.error('Error automations POST:', error);
      return NextResponse.json({ error: 'Error al crear automatización' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.SETTINGS_MANAGE },
);

export const PUT = withTenant(
  async (req, ctx, _params) => {
    try {
      const body = await req.json();
      const { id, name, trigger, conditions, actions, isActive } = body;

      if (!id) {
        return NextResponse.json({ error: 'id requerido' }, { status: 400 });
      }

      const existing = await prisma.automationRule.findUnique({ where: { id } });
      if (!existing) {
        return NextResponse.json({ error: 'Regla no encontrada' }, { status: 404 });
      }

      const denied = await assertTenantAccess(ctx, existing.companyId);
      if (denied) return denied;

      const rule = await prisma.automationRule.update({
        where: { id },
        data: {
          name: name?.trim() ?? existing.name,
          trigger: trigger ?? existing.trigger,
          conditions: conditions ?? existing.conditions,
          actions: actions ?? existing.actions,
          isActive: isActive ?? existing.isActive,
        },
      });

      await createAuditLog({
        companyId: existing.companyId,
        userId: ctx.user.id,
        action: 'update',
        entity: 'automation_rule',
        entityId: rule.id,
        oldData: existing,
        newData: rule,
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });

      return NextResponse.json(rule);
    } catch (error) {
      console.error('Error automations PUT:', error);
      return NextResponse.json({ error: 'Error al actualizar automatización' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.SETTINGS_MANAGE },
);

export const DELETE = withTenant(
  async (req, ctx, _params) => {
    try {
      const { searchParams } = new URL(req.url);
      const id = searchParams.get('id');

      if (!id) {
        return NextResponse.json({ error: 'id requerido' }, { status: 400 });
      }

      const existing = await prisma.automationRule.findUnique({ where: { id } });
      if (!existing) {
        return NextResponse.json({ error: 'Regla no encontrada' }, { status: 404 });
      }

      const denied = await assertTenantAccess(ctx, existing.companyId);
      if (denied) return denied;

      await prisma.automationRule.delete({ where: { id } });

      await createAuditLog({
        companyId: existing.companyId,
        userId: ctx.user.id,
        action: 'delete',
        entity: 'automation_rule',
        entityId: id,
        oldData: existing,
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });

      return NextResponse.json({ message: 'Automatización eliminada' });
    } catch (error) {
      console.error('Error automations DELETE:', error);
      return NextResponse.json({ error: 'Error al eliminar automatización' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.SETTINGS_MANAGE },
);
