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
export * from './fiscal-mapping';
export * from './customer-enrichment';
export { getCompanyCuit } from './company-cuit';
export { requestCAEForInvoice } from './request-cae-from-invoice';
