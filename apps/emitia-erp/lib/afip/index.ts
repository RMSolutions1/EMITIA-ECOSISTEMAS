import prisma from '@/lib/db';
import {
  getAFIPCredentials,
  getTicketAcceso,
} from './wsaa';
import {
  getPersona,
  getPersonaFallback,
  determineTaxCondition,
  buildPersonaName,
  PROVINCIAS_MAP,
} from './ws-padron';
import {
  IVA_TIPOS,
  checkServerStatus,
  getLastAuthorizedVoucher,
  requestCAE,
  consultVoucher,
  getEnabledVoucherTypes,
  getPointsOfSale,
  generateAFIPQR,
} from './wsfev1';

export {
  getAFIPCredentials,
  getTicketAcceso,
  getPersona,
  getPersonaFallback,
  determineTaxCondition,
  buildPersonaName,
  PROVINCIAS_MAP,
  IVA_TIPOS,
  checkServerStatus,
  getLastAuthorizedVoucher,
  requestCAE,
  consultVoucher,
  getEnabledVoucherTypes,
  getPointsOfSale,
  generateAFIPQR,
};

export type { InvoiceRequest, InvoiceItem, CAEResponse, CbteAsociado } from './wsfev1';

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
