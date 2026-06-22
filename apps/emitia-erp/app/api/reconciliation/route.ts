import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { createAuditLog } from '@/lib/audit-log';
import { PERMISSIONS } from '@/lib/rbac';
import { withTenant } from '@/lib/middleware-api';

export const dynamic = 'force-dynamic';

interface StatementLine {
  description: string;
  amount: number;
  statementDate?: string;
  reference?: string;
}

export const GET = withTenant(
  async (req, ctx, _params) => {
    try {
      if (!ctx.companyId) {
        return NextResponse.json({ error: 'Sin empresa' }, { status: 403 });
      }

      const { searchParams } = new URL(req.url);
      const bankAccountId = searchParams.get('bankAccountId');
      const reconciliationId = searchParams.get('id');

      if (reconciliationId) {
        const reconciliation = await prisma.bankReconciliation.findFirst({
          where: { id: reconciliationId, companyId: ctx.companyId },
          include: {
            items: { include: { bankMovement: true } },
            bankAccount: true,
          },
        });

        if (!reconciliation) {
          return NextResponse.json({ error: 'Conciliación no encontrada' }, { status: 404 });
        }

        return NextResponse.json(reconciliation);
      }

      const reconciliations = await prisma.bankReconciliation.findMany({
        where: {
          companyId: ctx.companyId,
          ...(bankAccountId ? { bankAccountId } : {}),
        },
        include: {
          bankAccount: { select: { id: true, alias: true, bankName: true, accountNumber: true } },
          _count: { select: { items: true } },
        },
        orderBy: { periodStart: 'desc' },
        take: 50,
      });

      return NextResponse.json(reconciliations);
    } catch (error) {
      console.error('Error reconciliation GET:', error);
      return NextResponse.json({ error: 'Error al obtener conciliaciones' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.ACCOUNTING_VIEW },
);

export const POST = withTenant(
  async (req, ctx, _params) => {
    try {
      if (!ctx.companyId) {
        return NextResponse.json({ error: 'Sin empresa' }, { status: 403 });
      }

      const body = await req.json();
      const { action } = body;

      if (action === 'match') {
        const { reconciliationId, itemId, bankMovementId, matched } = body;

        if (!reconciliationId || !itemId) {
          return NextResponse.json({ error: 'reconciliationId e itemId requeridos' }, { status: 400 });
        }

        const reconciliation = await prisma.bankReconciliation.findFirst({
          where: { id: reconciliationId, companyId: ctx.companyId },
        });

        if (!reconciliation) {
          return NextResponse.json({ error: 'Conciliación no encontrada' }, { status: 404 });
        }

        const item = await prisma.bankReconciliationItem.update({
          where: { id: itemId },
          data: {
            bankMovementId: bankMovementId || null,
            matched: matched !== false,
          },
          include: { bankMovement: true },
        });

        if (bankMovementId && matched !== false) {
          await prisma.bankMovement.update({
            where: { id: bankMovementId },
            data: { reconciled: true },
          });
        }

        return NextResponse.json(item);
      }

      const {
        bankAccountId,
        periodStart,
        periodEnd,
        bankBalance,
        bookBalance,
        notes,
        statementLines,
      } = body;

      if (!bankAccountId || !periodStart || !periodEnd) {
        return NextResponse.json(
          { error: 'bankAccountId, periodStart y periodEnd requeridos' },
          { status: 400 },
        );
      }

      const account = await prisma.bankAccount.findFirst({
        where: { id: bankAccountId, companyId: ctx.companyId },
      });

      if (!account) {
        return NextResponse.json({ error: 'Cuenta bancaria no encontrada' }, { status: 404 });
      }

      const book = bookBalance != null ? Number(bookBalance) : account.balance;
      const bank = Number(bankBalance) || 0;
      const difference = bank - book;

      const lines: StatementLine[] = Array.isArray(statementLines) ? statementLines : [];

      const reconciliation = await prisma.bankReconciliation.create({
        data: {
          companyId: ctx.companyId,
          bankAccountId,
          periodStart: new Date(periodStart),
          periodEnd: new Date(periodEnd),
          bankBalance: bank,
          bookBalance: book,
          difference,
          notes: notes || null,
          status: lines.length > 0 ? 'in_progress' : 'draft',
          items: {
            create: lines.map((line) => ({
              description: line.description || 'Movimiento extracto',
              amount: Number(line.amount) || 0,
              statementDate: line.statementDate ? new Date(line.statementDate) : null,
              matched: false,
            })),
          },
        },
        include: { items: true, bankAccount: true },
      });

      if (lines.length > 0) {
        const movements = await prisma.bankMovement.findMany({
          where: {
            bankAccountId,
            reconciled: false,
            date: {
              gte: new Date(periodStart),
              lte: new Date(periodEnd),
            },
          },
        });

        let autoMatched = 0;
        for (const item of reconciliation.items) {
          const match = movements.find(
            (m) =>
              !m.reconciled &&
              Math.abs(m.amount - item.amount) < 0.01 &&
              (item.description.includes(m.concept) ||
                m.concept.toLowerCase().includes(item.description.toLowerCase().slice(0, 8))),
          );

          if (match) {
            await prisma.bankReconciliationItem.update({
              where: { id: item.id },
              data: { bankMovementId: match.id, matched: true },
            });
            await prisma.bankMovement.update({
              where: { id: match.id },
              data: { reconciled: true },
            });
            autoMatched += 1;
          }
        }

        await createAuditLog({
          companyId: ctx.companyId,
          userId: ctx.user.id,
          action: 'upload',
          entity: 'bank_reconciliation',
          entityId: reconciliation.id,
          newData: { autoMatched, itemCount: lines.length },
          ipAddress: ctx.ip,
          userAgent: ctx.userAgent,
        });

        const updated = await prisma.bankReconciliation.findUnique({
          where: { id: reconciliation.id },
          include: { items: { include: { bankMovement: true } }, bankAccount: true },
        });

        return NextResponse.json(updated, { status: 201 });
      }

      await createAuditLog({
        companyId: ctx.companyId,
        userId: ctx.user.id,
        action: 'create',
        entity: 'bank_reconciliation',
        entityId: reconciliation.id,
        newData: reconciliation,
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });

      return NextResponse.json(reconciliation, { status: 201 });
    } catch (error) {
      console.error('Error reconciliation POST:', error);
      return NextResponse.json({ error: 'Error en conciliación bancaria' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.ACCOUNTING_MANAGE },
);
