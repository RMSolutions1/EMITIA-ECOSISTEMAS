import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { createAuditLog } from '@/lib/audit-log';
import { PERMISSIONS } from '@/lib/rbac';
import { assertTenantAccess, withTenant } from '@/lib/middleware-api';

export const dynamic = 'force-dynamic';

export const GET = withTenant(
  async (_req, ctx, params) => {
    try {
      const branch = await prisma.branch.findUnique({
        where: { id: params.id },
        include: {
          cashRegisters: { where: { isActive: true } },
          _count: { select: { users: true, sales: true } },
        },
      });

      if (!branch) {
        return NextResponse.json({ error: 'Sucursal no encontrada' }, { status: 404 });
      }

      const denied = await assertTenantAccess(ctx, branch.companyId);
      if (denied) return denied;

      return NextResponse.json(branch);
    } catch (error) {
      console.error('Error branch GET:', error);
      return NextResponse.json({ error: 'Error al obtener sucursal' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.SETTINGS_MANAGE },
);

export const PUT = withTenant(
  async (req, ctx, params) => {
    try {
      const existing = await prisma.branch.findUnique({ where: { id: params.id } });
      if (!existing) {
        return NextResponse.json({ error: 'Sucursal no encontrada' }, { status: 404 });
      }

      const denied = await assertTenantAccess(ctx, existing.companyId);
      if (denied) return denied;

      const body = await req.json();
      const { name, code, address, city, province, postalCode, phone, email, defaultPOS, isDefault, isActive } = body;

      if (isDefault) {
        await prisma.branch.updateMany({
          where: { companyId: existing.companyId },
          data: { isDefault: false },
        });
      }

      const branch = await prisma.branch.update({
        where: { id: params.id },
        data: {
          name: name?.trim() ?? existing.name,
          code: code?.trim() ?? existing.code,
          address: address ?? existing.address,
          city: city ?? existing.city,
          province: province ?? existing.province,
          postalCode: postalCode ?? existing.postalCode,
          phone: phone ?? existing.phone,
          email: email ?? existing.email,
          defaultPOS: defaultPOS != null ? Number(defaultPOS) : existing.defaultPOS,
          isDefault: isDefault ?? existing.isDefault,
          isActive: isActive ?? existing.isActive,
        },
      });

      await createAuditLog({
        companyId: existing.companyId,
        userId: ctx.user.id,
        action: 'update',
        entity: 'branch',
        entityId: branch.id,
        oldData: existing,
        newData: branch,
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });

      return NextResponse.json(branch);
    } catch (error: unknown) {
      console.error('Error branch PUT:', error);
      if ((error as { code?: string })?.code === 'P2002') {
        return NextResponse.json({ error: 'El código de sucursal ya existe' }, { status: 400 });
      }
      return NextResponse.json({ error: 'Error al actualizar sucursal' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.SETTINGS_MANAGE },
);

export const DELETE = withTenant(
  async (_req, ctx, params) => {
    try {
      const existing = await prisma.branch.findUnique({ where: { id: params.id } });
      if (!existing) {
        return NextResponse.json({ error: 'Sucursal no encontrada' }, { status: 404 });
      }

      const denied = await assertTenantAccess(ctx, existing.companyId);
      if (denied) return denied;

      const branch = await prisma.branch.update({
        where: { id: params.id },
        data: { isActive: false },
      });

      await createAuditLog({
        companyId: existing.companyId,
        userId: ctx.user.id,
        action: 'delete',
        entity: 'branch',
        entityId: branch.id,
        oldData: existing,
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });

      return NextResponse.json({ message: 'Sucursal desactivada', branch });
    } catch (error) {
      console.error('Error branch DELETE:', error);
      return NextResponse.json({ error: 'Error al eliminar sucursal' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.SETTINGS_MANAGE },
);
