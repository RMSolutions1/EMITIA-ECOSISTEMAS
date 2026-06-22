import prisma from '@emitia/database';

export async function getCompanyCuit(companyId?: string): Promise<string | undefined> {
  if (!companyId) return undefined;
  try {
    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: { cuit: true },
    });
    return company?.cuit || undefined;
  } catch (err) {
    console.error('[AFIP] Error obteniendo CUIT de empresa:', err);
    return undefined;
  }
}
