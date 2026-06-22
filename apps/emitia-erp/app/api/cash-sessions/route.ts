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
      const cashRegisterId = searchParams.get('cashRegisterId');
      const status = searchParams.get('status');

      const registers = await prisma.cashRegister.findMany({
        where: {
          companyId: ctx.companyId || undefined,
          ...(cashRegisterId ? { id: cashRegisterId } : {}),
        },
        select: { id: true },
      });

      const registerIds = registers.map((r) => r.id);
      if (registerIds.length === 0) {
        return NextResponse.json([]);
      }

      const sessions = await prisma.cashSession.findMany({
        where: {
          cashRegisterId: cashRegisterId ? cashRegisterId : { in: registerIds },
          ...(status ? { status } : {}),
        },
        include: {
          cashRegister: { select: { id: true, name: true, code: true } },
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { openedAt: 'desc' },
        take: Math.min(parseInt(searchParams.get('limit') || '50', 10), 200),
      });

      return NextResponse.json(sessions);
    } catch (error) {
      console.error('Error cash-sessions GET:', error);
      return NextResponse.json({ error: 'Error al obtener sesiones' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.POS_USE },
);

export const POST = withTenant(
  async (req, ctx, _params) => {
    try {
      if (!ctx.companyId) {
        return NextResponse.json({ error: 'Sin empresa' }, { status: 403 });
      }

      const body = await req.json();
      const { action, cashRegisterId, openingBalance, closingBalance, expectedBalance, notes } = body;

      if (!cashRegisterId) {
        return NextResponse.json({ error: 'cashRegisterId requerido' }, { status: 400 });
      }

      const register = await prisma.cashRegister.findUnique({
        where: { id: cashRegisterId },
        include: { sessions: { where: { status: 'open' }, take: 1 } },
      });

      if (!register || register.companyId !== ctx.companyId) {
        return NextResponse.json({ error: 'Caja no encontrada' }, { status: 404 });
      }

      if (action === 'close') {
        const openSession = register.sessions[0];
        if (!openSession) {
          return NextResponse.json({ error: 'No hay sesión abierta' }, { status: 400 });
        }

        const closing = Number(closingBalance) || 0;
        const expected = expectedBalance != null ? Number(expectedBalance) : closing;
        const difference = closing - expected;

        const session = await prisma.cashSession.update({
          where: { id: openSession.id },
          data: {
            status: 'closed',
            closedAt: new Date(),
            closingBalance: closing,
            expectedBalance: expected,
            difference,
            notes: notes || openSession.notes,
          },
          include: {
            cashRegister: { select: { id: true, name: true, code: true } },
            user: { select: { id: true, name: true, email: true } },
          },
        });

        await createAuditLog({
          companyId: ctx.companyId,
          userId: ctx.user.id,
          action: 'close',
          entity: 'cash_session',
          entityId: session.id,
          newData: session,
          ipAddress: ctx.ip,
          userAgent: ctx.userAgent,
        });

        return NextResponse.json(session);
      }

      if (register.sessions.length > 0) {
        return NextResponse.json({ error: 'Ya existe una sesión abierta en esta caja' }, { status: 400 });
      }

      const session = await prisma.cashSession.create({
        data: {
          cashRegisterId,
          userId: ctx.user.id,
          openingBalance: Number(openingBalance) || 0,
          notes: notes || null,
          status: 'open',
        },
        include: {
          cashRegister: { select: { id: true, name: true, code: true } },
          user: { select: { id: true, name: true, email: true } },
        },
      });

      await createAuditLog({
        companyId: ctx.companyId,
        userId: ctx.user.id,
        action: 'open',
        entity: 'cash_session',
        entityId: session.id,
        newData: session,
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });

      return NextResponse.json(session, { status: 201 });
    } catch (error) {
      console.error('Error cash-sessions POST:', error);
      return NextResponse.json({ error: 'Error al gestionar sesión de caja' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.POS_USE },
);
