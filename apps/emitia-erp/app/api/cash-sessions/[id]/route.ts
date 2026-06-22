import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { PERMISSIONS } from '@/lib/rbac';
import { assertTenantAccess, withTenant } from '@/lib/middleware-api';

export const dynamic = 'force-dynamic';

export const GET = withTenant(
  async (_req, ctx, params) => {
    try {
      const session = await prisma.cashSession.findUnique({
        where: { id: params.id },
        include: {
          cashRegister: true,
          user: { select: { id: true, name: true, email: true } },
        },
      });

      if (!session) {
        return NextResponse.json({ error: 'Sesión no encontrada' }, { status: 404 });
      }

      const denied = await assertTenantAccess(ctx, session.cashRegister.companyId);
      if (denied) return denied;

      return NextResponse.json(session);
    } catch (error) {
      console.error('Error cash-session GET:', error);
      return NextResponse.json({ error: 'Error al obtener sesión' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.POS_USE },
);

export const PUT = withTenant(
  async (req, ctx, params) => {
    try {
      const existing = await prisma.cashSession.findUnique({
        where: { id: params.id },
        include: { cashRegister: true },
      });

      if (!existing) {
        return NextResponse.json({ error: 'Sesión no encontrada' }, { status: 404 });
      }

      const denied = await assertTenantAccess(ctx, existing.cashRegister.companyId);
      if (denied) return denied;

      if (existing.status === 'closed') {
        return NextResponse.json({ error: 'La sesión ya está cerrada' }, { status: 400 });
      }

      const body = await req.json();
      const { notes, expectedBalance } = body;

      const session = await prisma.cashSession.update({
        where: { id: params.id },
        data: {
          notes: notes ?? existing.notes,
          expectedBalance: expectedBalance != null ? Number(expectedBalance) : existing.expectedBalance,
        },
        include: {
          cashRegister: { select: { id: true, name: true, code: true } },
          user: { select: { id: true, name: true, email: true } },
        },
      });

      return NextResponse.json(session);
    } catch (error) {
      console.error('Error cash-session PUT:', error);
      return NextResponse.json({ error: 'Error al actualizar sesión' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.POS_USE },
);

export const DELETE = withTenant(
  async (_req, ctx, params) => {
    try {
      const existing = await prisma.cashSession.findUnique({
        where: { id: params.id },
        include: { cashRegister: true },
      });

      if (!existing) {
        return NextResponse.json({ error: 'Sesión no encontrada' }, { status: 404 });
      }

      const denied = await assertTenantAccess(ctx, existing.cashRegister.companyId);
      if (denied) return denied;

      if (existing.status === 'open') {
        return NextResponse.json(
          { error: 'Cerrá la sesión antes de eliminarla' },
          { status: 400 },
        );
      }

      await prisma.cashSession.delete({ where: { id: params.id } });

      return NextResponse.json({ message: 'Sesión eliminada' });
    } catch (error) {
      console.error('Error cash-session DELETE:', error);
      return NextResponse.json({ error: 'Error al eliminar sesión' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.POS_USE },
);
