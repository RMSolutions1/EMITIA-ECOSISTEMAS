import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { createAuditLog } from '@/lib/audit-log';
import { checkPlanLimit } from '@/lib/plan-enforcement';
import { PERMISSIONS } from '@/lib/rbac';
import { withTenant, tenantWhere } from '@/lib/middleware-api';

export const dynamic = 'force-dynamic';

export const GET = withTenant(
  async (req, ctx, _params) => {
    try {
      const { searchParams } = new URL(req.url);
      const companyIdParam = searchParams.get('companyId');
      const where = tenantWhere(ctx, companyIdParam);

      if (!where) {
        return NextResponse.json({ error: 'companyId requerido' }, { status: 400 });
      }

      const branchWhere = { ...where } as { companyId: string; isActive?: boolean };
      if (searchParams.get('includeInactive') !== 'true') {
        branchWhere.isActive = true;
      }

      const branches = await prisma.branch.findMany({
        where: branchWhere,
        orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
        include: {
          _count: { select: { users: true, cashRegisters: true } },
        },
      });

      return NextResponse.json(branches);
    } catch (error) {
      console.error('Error branches GET:', error);
      return NextResponse.json({ error: 'Error al obtener sucursales' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.SETTINGS_MANAGE },
);

export const POST = withTenant(
  async (req, ctx, _params) => {
    try {
      const body = await req.json();
      const companyId = ctx.isSuperadmin ? (body.companyId || ctx.companyId) : ctx.companyId;

      if (!companyId) {
        return NextResponse.json({ error: 'companyId requerido' }, { status: 400 });
      }
      const { name, code, address, city, province, postalCode, phone, email, defaultPOS, isDefault } = body;

      if (!name?.trim()) {
        return NextResponse.json({ error: 'Nombre requerido' }, { status: 400 });
      }

      const branchCount = await prisma.branch.count({ where: { companyId, isActive: true } });
      const planCheck = await checkPlanLimit(ctx.user.companyPlan || 'free', 'branches', branchCount);
      if (!planCheck.allowed) {
        return NextResponse.json({ error: planCheck.message }, { status: 403 });
      }

      const branchCode =
        code?.trim() ||
        `SUC-${String(branchCount + 1).padStart(2, '0')}`;

      if (isDefault) {
        await prisma.branch.updateMany({ where: { companyId }, data: { isDefault: false } });
      }

      const branch = await prisma.branch.create({
        data: {
          companyId,
          name: name.trim(),
          code: branchCode,
          address: address || null,
          city: city || null,
          province: province || null,
          postalCode: postalCode || null,
          phone: phone || null,
          email: email || null,
          defaultPOS: defaultPOS != null ? Number(defaultPOS) : null,
          isDefault: Boolean(isDefault),
        },
      });

      await createAuditLog({
        companyId,
        userId: ctx.user.id,
        action: 'create',
        entity: 'branch',
        entityId: branch.id,
        newData: branch,
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });

      return NextResponse.json(branch, { status: 201 });
    } catch (error: unknown) {
      console.error('Error branches POST:', error);
      if ((error as { code?: string })?.code === 'P2002') {
        return NextResponse.json({ error: 'El código de sucursal ya existe' }, { status: 400 });
      }
      return NextResponse.json({ error: 'Error al crear sucursal' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.SETTINGS_MANAGE },
);
