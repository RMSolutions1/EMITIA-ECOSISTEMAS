export interface PublicStats {
  comprobantes: number;
  empresasActivas: number;
  facturadoTotal: number;
  updatedAt: string;
}

export function shouldShowPublicStats(stats: PublicStats): boolean {
  return stats.comprobantes >= 100 || stats.empresasActivas >= 10 || stats.facturadoTotal >= 1_000_000;
}

export async function getPublicStats(): Promise<PublicStats | null> {
  const apiUrl = process.env.ERP_API_URL || process.env.NEXT_PUBLIC_ERP_API_URL || 'http://localhost:3000';
  try {
    const res = await fetch(`${apiUrl}/api/public/stats`, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}
