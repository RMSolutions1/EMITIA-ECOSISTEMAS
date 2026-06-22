import prisma from '@emitia/database';
import {
  requestCAE,
  generateAFIPQR,
  type InvoiceRequest,
} from './wsfev1';
import { getAFIPCredentials } from './wsaa';
import { getCompanyCuit } from './company-cuit';
import {
  formatAfipErrors,
  getCondicionIVAReceptorId,
  validateCAECompatibility,
} from './fiscal-mapping';

interface RequestCAEOptions {
  companyId?: string;
  role?: string;
}

interface InvoiceItemRow {
  name?: string;
  description?: string;
  quantity?: number;
  unitPrice?: number;
  discount?: number;
  taxRate?: number;
  ivaRate?: number;
  subtotal?: number;
}

function getIvaId(taxRate: number): number {
  if (taxRate === 21) return 5;
  if (taxRate === 10.5) return 4;
  if (taxRate === 27) return 6;
  if (taxRate === 5) return 8;
  if (taxRate === 2.5) return 9;
  return 3;
}

function getDocTipo(document?: string | null): number {
  const digits = (document || '').replace(/\D/g, '');
  if (digits.length === 11) return 80;
  if (digits.length >= 7 && digits.length <= 8) return 96;
  return 99;
}

function parseInvoiceItems(items: unknown, invoiceType: string): InvoiceRequest['items'] {
  const rows = Array.isArray(items) ? (items as InvoiceItemRow[]) : [];
  const isFacturaA = invoiceType === 'A';

  if (rows.length === 0) {
    return [
      {
        descripcion: 'Servicios / productos',
        cantidad: 1,
        precioUnitario: 0,
        bonificacion: 0,
        ivaId: 5,
      },
    ];
  }

  return rows.map((item) => {
    const qty = item.quantity || 1;
    const unitPrice = item.unitPrice || 0;
    const discountPct = item.discount || 0;
    const gross = qty * unitPrice * (1 - discountPct / 100);
    const ivaRate = item.taxRate ?? item.ivaRate ?? 21;
    const neto = isFacturaA ? gross : gross / (1 + ivaRate / 100);

    return {
      descripcion: item.name || item.description || 'Item',
      cantidad: qty,
      precioUnitario: Math.round((neto / qty) * 100) / 100,
      bonificacion: 0,
      ivaId: getIvaId(ivaRate),
    };
  });
}

export async function requestCAEForInvoice(invoiceId: string, options: RequestCAEOptions = {}) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { company: true },
  });

  if (!invoice) {
    return { success: false, error: 'Comprobante no encontrado' };
  }

  if (options.role !== 'superadmin' && options.companyId && invoice.companyId !== options.companyId) {
    return { success: false, error: 'Sin acceso a este comprobante' };
  }

  if (invoice.cae && invoice.status === 'emitida') {
    return {
      success: true,
      cae: invoice.cae,
      caeVencimiento: invoice.caeExpiration
        ? `${invoice.caeExpiration.getFullYear()}${String(invoice.caeExpiration.getMonth() + 1).padStart(2, '0')}${String(invoice.caeExpiration.getDate()).padStart(2, '0')}`
        : undefined,
      comprobanteNumero: invoice.sequenceNumber || undefined,
      invoiceNumber: invoice.invoiceNumber,
      qrUrl: invoice.qrUrl || undefined,
      alreadyAuthorized: true,
    };
  }

  const company = invoice.company;
  const emisorCondition = company?.condicionIva || 'responsable_inscripto';
  const receptorCondition = invoice.customerTaxCondition || 'consumidor_final';
  const documentCode = invoice.documentCode || '006';
  const cbteTipo = parseInt(documentCode, 10);
  const pos = invoice.pointOfSale || company?.defaultPOS || 1;

  const validation = validateCAECompatibility({
    documentCode,
    emisorCondition,
    receptorCondition,
    customerDocument: invoice.customerDocument || undefined,
  });

  if (!validation.ok) {
    return {
      success: false,
      error: validation.error,
      suggestedDocumentCode: validation.suggestedDocumentCode,
      suggestedDocumentName: validation.suggestedDocumentName,
    };
  }

  const afipItems = parseInvoiceItems(invoice.items, invoice.invoiceType);
  const companyCuit = await getCompanyCuit(invoice.companyId);
  const { cuit: afipCuit } = getAFIPCredentials();
  const cuitEmisor = companyCuit || afipCuit;

  const invoiceReq: InvoiceRequest = {
    puntoVenta: pos,
    tipoComprobante: cbteTipo,
    concepto: invoice.concept || 1,
    tipoDocumento: getDocTipo(invoice.customerDocument),
    nroDocumento: invoice.customerDocument || '0',
    items: afipItems,
    condicionIVAReceptorId: getCondicionIVAReceptorId(receptorCondition),
    numeroComprobante: invoice.sequenceNumber || undefined,
    moneda: invoice.currency === 'USD' ? 'DOL' : 'PES',
    cotizacion: invoice.currencyRate || 1,
  };

  if (invoice.serviceStartDate) {
    const d = invoice.serviceStartDate;
    invoiceReq.fechaServicioDesde = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  }
  if (invoice.serviceEndDate) {
    const d = invoice.serviceEndDate;
    invoiceReq.fechaServicioHasta = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  }
  if (invoice.paymentDueDate) {
    const d = invoice.paymentDueDate;
    invoiceReq.fechaVencimientoPago = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  }

  try {
    const result = await requestCAE(invoiceReq, companyCuit);

    if (!result.success || !result.cae) {
      return {
        success: false,
        error: formatAfipErrors(result.errores, result.observaciones),
        errores: result.errores,
        observaciones: result.observaciones,
      };
    }

    const comprobanteNumero = result.comprobanteNumero || invoice.sequenceNumber || 0;
    const caeVencimiento = result.caeVencimiento || '';
    const fechaStr = invoice.createdAt.toISOString().slice(0, 10);

    const qrUrl = generateAFIPQR({
      ver: 1,
      fecha: fechaStr,
      cuit: cuitEmisor,
      ptoVta: pos,
      tipoCmp: cbteTipo,
      nroCmp: comprobanteNumero,
      importe: Math.round(invoice.total * 100) / 100,
      moneda: invoice.currency === 'USD' ? 'DOL' : 'PES',
      ctz: invoice.currencyRate || 1,
      tipoDocRec: getDocTipo(invoice.customerDocument),
      nroDocRec: parseInt((invoice.customerDocument || '0').replace(/\D/g, ''), 10) || 0,
      tipoCodAut: 'E',
      codAut: parseInt(result.cae, 10) || result.cae,
    });

    const caeExpDate = caeVencimiento
      ? new Date(
          `${caeVencimiento.substring(0, 4)}-${caeVencimiento.substring(4, 6)}-${caeVencimiento.substring(6, 8)}`,
        )
      : new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);

    const invoiceNumber = `${String(pos).padStart(4, '0')}-${String(comprobanteNumero).padStart(8, '0')}`;

    await prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        cae: result.cae,
        caeExpiration: caeExpDate,
        status: 'emitida',
        invoiceNumber,
        sequenceNumber: comprobanteNumero,
        qrUrl,
        afipResponse: result as object,
      },
    });

    await prisma.company
      .update({
        where: { id: invoice.companyId },
        data: { nextInvoiceNum: comprobanteNumero + 1 },
      })
      .catch(() => undefined);

    return {
      success: true,
      cae: result.cae,
      caeVencimiento,
      comprobanteNumero,
      invoiceNumber,
      qrUrl,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error de conexión con AFIP';
    return { success: false, error: message };
  }
}
