export interface FiscalQrInput {
  date: Date | string;
  cuit: string;
  pointOfSale: number;
  documentCode: string;
  documentNumber: string;
  total: number;
  currency?: string;
  currencyRate?: number;
  customerCuit?: string;
  customerDocument?: string;
  cae: string;
}

function formatQrDate(date: Date | string): string {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parseComprobanteNumber(documentNumber: string): number {
  const digits = String(documentNumber).replace(/\D/g, '');
  if (!digits) return 0;
  return parseInt(digits.slice(-8), 10) || parseInt(digits, 10) || 0;
}

function getTipoDocRec(customerCuit?: string, customerDocument?: string): number {
  const doc = (customerCuit || customerDocument || '').replace(/\D/g, '');
  if (doc.length === 11) return 80;
  if (doc.length >= 7 && doc.length <= 8) return 96;
  return 99;
}

function getNroDocRec(customerCuit?: string, customerDocument?: string): number {
  const doc = (customerCuit || customerDocument || '').replace(/\D/g, '');
  if (!doc) return 0;
  return parseInt(doc, 10) || 0;
}

export function buildFiscalQrPayload(input: FiscalQrInput): Record<string, unknown> {
  return {
    ver: 1,
    fecha: formatQrDate(input.date),
    cuit: parseInt(input.cuit.replace(/\D/g, ''), 10),
    ptoVta: input.pointOfSale,
    tipoCmp: parseInt(String(input.documentCode).padStart(3, '0'), 10) || 6,
    nroCmp: parseComprobanteNumber(input.documentNumber),
    importe: Math.round(input.total * 100) / 100,
    moneda: input.currency === 'USD' ? 'DOL' : 'PES',
    ctz: input.currencyRate || 1,
    tipoDocRec: getTipoDocRec(input.customerCuit, input.customerDocument),
    nroDocRec: getNroDocRec(input.customerCuit, input.customerDocument),
    tipoCodAut: 'E',
    codAut: parseInt(input.cae, 10) || input.cae,
  };
}

export function buildFiscalQrUrl(payload: Record<string, unknown>): string {
  const base64 = Buffer.from(JSON.stringify(payload)).toString('base64');
  return `https://www.afip.gob.ar/fe/qr/?p=${base64}`;
}

export function buildFiscalQrImageUrl(qrUrl: string, size = 120): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(qrUrl)}`;
}
