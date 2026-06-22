import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { createAuditLog } from '@/lib/audit-log';
import { PERMISSIONS } from '@/lib/rbac';
import { withTenant } from '@/lib/middleware-api';

export const dynamic = 'force-dynamic';

export const GET = withTenant(
  async (req, ctx, _params) => {
    try {
      if (!ctx.companyId && !ctx.isSuperadmin) {
        return NextResponse.json({ error: 'Sin empresa' }, { status: 403 });
      }

      const { searchParams } = new URL(req.url);
      const search = searchParams.get('search') ?? '';
      const status = searchParams.get('status');
      const stageId = searchParams.get('pipelineStageId');

      const where: {
        companyId?: string;
        status?: string;
        pipelineStageId?: string;
        OR?: Array<Record<string, unknown>>;
      } = {};

      if (ctx.companyId) where.companyId = ctx.companyId;
      if (status) where.status = status;
      if (stageId) where.pipelineStageId = stageId;

      if (search) {
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search, mode: 'insensitive' } },
          { document: { contains: search, mode: 'insensitive' } },
        ];
      }

      const prospects = await prisma.prospect.findMany({
        where,
        include: {
          pipelineStage: true,
          assignedUser: { select: { id: true, name: true, email: true } },
          _count: { select: { activities: true } },
        },
        orderBy: { updatedAt: 'desc' },
        take: Math.min(parseInt(searchParams.get('limit') || '100', 10), 200),
      });

      return NextResponse.json(prospects);
    } catch (error) {
      console.error('Error prospects GET:', error);
      return NextResponse.json({ error: 'Error al obtener prospectos' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.CUSTOMERS_VIEW },
);

export const POST = withTenant(
  async (req, ctx, _params) => {
    try {
      if (!ctx.companyId) {
        return NextResponse.json({ error: 'Sin empresa' }, { status: 403 });
      }

      const body = await req.json();
      const {
        name,
        email,
        phone,
        document,
        source,
        pipelineStageId,
        assignedUserId,
        estimatedValue,
        notes,
      } = body;

      if (!name?.trim()) {
        return NextResponse.json({ error: 'Nombre requerido' }, { status: 400 });
      }

      const prospect = await prisma.prospect.create({
        data: {
          companyId: ctx.companyId,
          name: name.trim(),
          email: email || null,
          phone: phone || null,
          document: document || null,
          source: source || null,
          pipelineStageId: pipelineStageId || null,
          assignedUserId: assignedUserId || null,
          estimatedValue: estimatedValue != null ? Number(estimatedValue) : null,
          notes: notes || null,
        },
        include: {
          pipelineStage: true,
          assignedUser: { select: { id: true, name: true, email: true } },
        },
      });

      await createAuditLog({
        companyId: ctx.companyId,
        userId: ctx.user.id,
        action: 'create',
        entity: 'prospect',
        entityId: prospect.id,
        newData: prospect,
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });

      return NextResponse.json(prospect, { status: 201 });
    } catch (error) {
      console.error('Error prospects POST:', error);
      return NextResponse.json({ error: 'Error al crear prospecto' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.CUSTOMERS_MANAGE },
);
