import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { PERMISSIONS } from '@/lib/rbac';
import { withTenant } from '@/lib/middleware-api';

export const dynamic = 'force-dynamic';

export const GET = withTenant(
  async (req, ctx, _params) => {
    try {
      if (!ctx.companyId) {
        return NextResponse.json({ error: 'Sin empresa' }, { status: 403 });
      }

      const { searchParams } = new URL(req.url);
      const accountCode = searchParams.get('accountCode');
      const from = searchParams.get('from');
      const to = searchParams.get('to');
      const limit = Math.min(parseInt(searchParams.get('limit') || '200', 10), 500);

      const dateFilter: { gte?: Date; lte?: Date } = {};
      if (from) dateFilter.gte = new Date(from);
      if (to) dateFilter.lte = new Date(to);

      const entries = await prisma.journalEntry.findMany({
        where: {
          companyId: ctx.companyId,
          ...(Object.keys(dateFilter).length ? { date: dateFilter } : {}),
          ...(accountCode
            ? { lines: { some: { accountCode } } }
            : {}),
        },
        include: {
          lines: accountCode
            ? { where: { accountCode } }
            : true,
        },
        orderBy: [{ date: 'asc' }, { entryNumber: 'asc' }],
        take: limit,
      });

      let runningBalance = 0;
      const ledger = entries.flatMap((entry) =>
        entry.lines.map((line) => {
          runningBalance += line.debit - line.credit;
          return {
            entryId: entry.id,
            entryNumber: entry.entryNumber,
            date: entry.date,
            description: entry.description,
            reference: entry.reference,
            accountCode: line.accountCode,
            accountName: line.accountName,
            debit: line.debit,
            credit: line.credit,
            runningBalance,
          };
        }),
      );

      const totals = ledger.reduce(
        (acc, row) => ({
          debit: acc.debit + row.debit,
          credit: acc.credit + row.credit,
        }),
        { debit: 0, credit: 0 },
      );

      return NextResponse.json({
        accountCode: accountCode || null,
        from: from || null,
        to: to || null,
        totals,
        entries: ledger,
      });
    } catch (error) {
      console.error('Error accounting ledger:', error);
      return NextResponse.json({ error: 'Error al obtener libro mayor' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.ACCOUNTING_VIEW, planResource: 'accounting' },
);
