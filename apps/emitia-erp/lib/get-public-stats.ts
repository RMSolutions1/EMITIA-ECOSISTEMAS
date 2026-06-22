import prisma from '@/lib/db';

export interface PublicStats {
  comprobantes: number;
  empresasActivas: number;
  facturadoTotal: number;
  updatedAt: string;
}

export function shouldShowPublicStats(stats: PublicStats): boolean {
  return stats.comprobantes >= 100 || stats.empresasActivas >= 10 || stats.facturadoTotal >= 1_000_000;
}

export async function getPublicStats(): Promise<PublicStats> {
  const [comprobantes, empresasActivas, facturadoAgg] = await Promise.all([
    prisma.invoice.count({ where: { status: 'emitida' } }),
    prisma.company.count({ where: { status: 'active' } }),
    prisma.invoice.aggregate({
      where: { status: 'emitida' },
      _sum: { total: true },
    }),
  ]);

  return {
    comprobantes,
    empresasActivas,
    facturadoTotal: facturadoAgg._sum.total || 0,
    updatedAt: new Date().toISOString(),
  };
}
