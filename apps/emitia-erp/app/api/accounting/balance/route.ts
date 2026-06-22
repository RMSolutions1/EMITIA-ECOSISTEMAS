import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { PERMISSIONS } from '@/lib/rbac';
import { withTenant } from '@/lib/middleware-api';

export const dynamic = 'force-dynamic';

type AccountType = 'asset' | 'liability' | 'equity' | 'income' | 'expense';

interface BalanceLine {
  code: string;
  name: string;
  type: AccountType;
  debit: number;
  credit: number;
  balance: number;
}

function signedBalance(type: AccountType, debit: number, credit: number): number {
  const net = debit - credit;
  if (type === 'asset' || type === 'expense') return net;
  return credit - debit;
}

export const GET = withTenant(
  async (req, ctx, _params) => {
    try {
      if (!ctx.companyId) {
        return NextResponse.json({ error: 'Sin empresa' }, { status: 403 });
      }

      const { searchParams } = new URL(req.url);
      const asOf = searchParams.get('asOf');
      const asOfDate = asOf ? new Date(asOf) : new Date();

      const accounts = await prisma.chartAccount.findMany({
        where: { companyId: ctx.companyId, isActive: true },
        orderBy: { code: 'asc' },
      });

      const entries = await prisma.journalEntry.findMany({
        where: {
          companyId: ctx.companyId,
          date: { lte: asOfDate },
        },
        include: { lines: true },
      });

      const totals = new Map<string, { debit: number; credit: number }>();

      for (const entry of entries) {
        for (const line of entry.lines) {
          const current = totals.get(line.accountCode) || { debit: 0, credit: 0 };
          current.debit += line.debit;
          current.credit += line.credit;
          totals.set(line.accountCode, current);
        }
      }

      const lines: BalanceLine[] = accounts.map((account) => {
        const t = totals.get(account.code) || { debit: 0, credit: 0 };
        const type = account.type as AccountType;
        return {
          code: account.code,
          name: account.name,
          type,
          debit: t.debit,
          credit: t.credit,
          balance: signedBalance(type, t.debit, t.credit),
        };
      });

      const byType = (type: AccountType) =>
        lines.filter((l) => l.type === type).reduce((s, l) => s + l.balance, 0);

      const assets = byType('asset');
      const liabilities = byType('liability');
      const equity = byType('equity');
      const income = byType('income');
      const expenses = byType('expense');
      const result = income - expenses;

      return NextResponse.json({
        asOf: asOfDate.toISOString(),
        lines,
        summary: {
          assets,
          liabilities,
          equity,
          income,
          expenses,
          result,
          liabilitiesAndEquity: liabilities + equity + result,
          balanced: Math.abs(assets - (liabilities + equity + result)) < 0.02,
        },
      });
    } catch (error) {
      console.error('Error accounting balance:', error);
      return NextResponse.json({ error: 'Error al calcular balance' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.ACCOUNTING_VIEW, planResource: 'accounting' },
);
