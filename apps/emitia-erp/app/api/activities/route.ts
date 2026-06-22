import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { createAuditLog } from '@/lib/audit-log';
import { PERMISSIONS } from '@/lib/rbac';
import { withTenant } from '@/lib/middleware-api';

export const dynamic = 'force-dynamic';

const VALID_TYPES = new Set(['call', 'email', 'meeting', 'note', 'task']);

export const GET = withTenant(
  async (req, ctx, _params) => {
    try {
      if (!ctx.companyId && !ctx.isSuperadmin) {
        return NextResponse.json({ error: 'Sin empresa' }, { status: 403 });
      }

      const { searchParams } = new URL(req.url);
      const prospectId = searchParams.get('prospectId');
      const customerId = searchParams.get('customerId');
      const status = searchParams.get('status');
      const userId = searchParams.get('userId');

      const activities = await prisma.activity.findMany({
        where: {
          companyId: ctx.companyId || undefined,
          ...(prospectId ? { prospectId } : {}),
          ...(customerId ? { customerId } : {}),
          ...(status ? { status } : {}),
          ...(userId ? { userId } : {}),
        },
        include: {
          prospect: { select: { id: true, name: true } },
          customer: { select: { id: true, name: true } },
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
        take: Math.min(parseInt(searchParams.get('limit') || '100', 10), 200),
      });

      return NextResponse.json(activities);
    } catch (error) {
      console.error('Error activities GET:', error);
      return NextResponse.json({ error: 'Error al obtener actividades' }, { status: 500 });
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
      const { type, subject, description, prospectId, customerId, userId, dueDate, status } = body;

      if (!type || !VALID_TYPES.has(type)) {
        return NextResponse.json(
          { error: 'Tipo inválido. Usá: call, email, meeting, note, task' },
          { status: 400 },
        );
      }

      if (!subject?.trim()) {
        return NextResponse.json({ error: 'Asunto requerido' }, { status: 400 });
      }

      if (!prospectId && !customerId) {
        return NextResponse.json(
          { error: 'prospectId o customerId requerido' },
          { status: 400 },
        );
      }

      const activity = await prisma.activity.create({
        data: {
          companyId: ctx.companyId,
          type,
          subject: subject.trim(),
          description: description || null,
          prospectId: prospectId || null,
          customerId: customerId || null,
          userId: userId || ctx.user.id,
          dueDate: dueDate ? new Date(dueDate) : null,
          status: status || 'pending',
        },
        include: {
          prospect: { select: { id: true, name: true } },
          customer: { select: { id: true, name: true } },
          user: { select: { id: true, name: true, email: true } },
        },
      });

      await createAuditLog({
        companyId: ctx.companyId,
        userId: ctx.user.id,
        action: 'create',
        entity: 'activity',
        entityId: activity.id,
        newData: activity,
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });

      return NextResponse.json(activity, { status: 201 });
    } catch (error) {
      console.error('Error activities POST:', error);
      return NextResponse.json({ error: 'Error al crear actividad' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.CUSTOMERS_MANAGE },
);

export const PUT = withTenant(
  async (req, ctx, _params) => {
    try {
      if (!ctx.companyId) {
        return NextResponse.json({ error: 'Sin empresa' }, { status: 403 });
      }

      const body = await req.json();
      const { id, subject, description, dueDate, status, completedAt } = body;

      if (!id) {
        return NextResponse.json({ error: 'id requerido' }, { status: 400 });
      }

      const existing = await prisma.activity.findUnique({ where: { id } });
      if (!existing || existing.companyId !== ctx.companyId) {
        return NextResponse.json({ error: 'Actividad no encontrada' }, { status: 404 });
      }

      const nextStatus = status ?? existing.status;
      const activity = await prisma.activity.update({
        where: { id },
        data: {
          subject: subject?.trim() ?? existing.subject,
          description: description ?? existing.description,
          dueDate: dueDate ? new Date(dueDate) : existing.dueDate,
          status: nextStatus,
          completedAt:
            completedAt != null
              ? new Date(completedAt)
              : nextStatus === 'completed'
                ? new Date()
                : existing.completedAt,
        },
        include: {
          prospect: { select: { id: true, name: true } },
          customer: { select: { id: true, name: true } },
          user: { select: { id: true, name: true, email: true } },
        },
      });

      return NextResponse.json(activity);
    } catch (error) {
      console.error('Error activities PUT:', error);
      return NextResponse.json({ error: 'Error al actualizar actividad' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.CUSTOMERS_MANAGE },
);
