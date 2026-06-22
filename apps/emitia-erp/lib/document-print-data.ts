import type { DocumentCompany, DocumentCustomer, DocumentData, DocumentItem } from '@/components/print-document';
import { getDocumentLetter } from '@/lib/document-codes';

export interface BusinessConfig {
  businessName?: string;
  legalName?: string;
  cuit?: string;
  iibb?: string;
  condicionIva?: string;
  address?: string;
  city?: string;
  province?: string;
  phone?: string;
  email?: string;
  website?: string;
  fechaInicioActividad?: string;
  activityStartDate?: string;
  inicioActividades?: string;
  logo?: string;
  logoUrl?: string;
  defaultPOS?: number;
}

export interface PrintPayload {
  company: DocumentCompany;
  customer?: DocumentCustomer;
  docData: DocumentData;
}

function mapCompany(config?: BusinessConfig | null): DocumentCompany {
  const activityDate =
    config?.fechaInicioActividad || config?.activityStartDate || config?.inicioActividades;

  return {
    businessName: config?.businessName || config?.legalName || 'Mi Negocio',
    legalName: config?.legalName,
    cuit: config?.cuit,
    iibb: config?.iibb,
    condicionIva: config?.condicionIva || 'responsable_inscripto',
    address: config?.address,
    city: config?.city,
    province: config?.province,
    phone: config?.phone,
    email: config?.email,
    website: config?.website,
    fechaInicioActividad: activityDate,
    logo: config?.logo || config?.logoUrl,
    defaultPOS: config?.defaultPOS || 1,
  };
}

function getLetterFromInvoice(invoiceType?: string, documentCode?: string): DocumentData['documentLetter'] {
  const letter = (getDocumentLetter(documentCode || '006') || invoiceType || 'B').charAt(0);
  if (['A', 'B', 'C', 'E', 'T', 'X'].includes(letter)) {
    return letter as DocumentData['documentLetter'];
  }
  return 'B';
}

function mapDocumentType(raw?: string): DocumentData['documentType'] {
  if (!raw) return 'factura';
  if (raw.includes('credito') || raw === 'nota_credito') return 'nota_credito';
  if (raw.includes('debito') || raw === 'nota_debito') return 'nota_debito';
  if (raw === 'remito') return 'remito';
  if (raw === 'presupuesto') return 'presupuesto';
  if (raw === 'ticket') return 'ticket';
  return 'factura';
}

function parseItems(items: unknown, defaultTaxRate = 21): DocumentItem[] {
  if (!Array.isArray(items)) return [];

  return items.map((raw) => {
    const item = raw as Record<string, unknown>;
    const quantity = Number(item.quantity) || 1;
    const unitPrice = Number(item.unitPrice ?? item.price) || 0;
    const discount = Number(item.discount) || 0;
    const subtotal =
      Number(item.subtotal) ||
      Number(item.total) ||
      quantity * unitPrice * (1 - discount / 100);
    const ivaRate = Number(item.taxRate ?? item.ivaRate) || defaultTaxRate;
    const ivaAmount = Number(item.ivaAmount ?? item.tax) || subtotal * (ivaRate / 100);

    return {
      name: String(item.name || item.description || item.productName || 'Item'),
      description: item.description ? String(item.description) : undefined,
      code: item.code ? String(item.code) : item.sku ? String(item.sku) : item.productSku ? String(item.productSku) : undefined,
      unit: item.unit ? String(item.unit) : 'UNIDAD',
      quantity,
      unitPrice,
      discount,
      ivaRate,
      ivaAmount,
      subtotal,
    };
  });
}

function parseSequenceNumber(invoiceNumber?: string, sequenceNumber?: number | null): string {
  if (sequenceNumber != null) return String(sequenceNumber);
  if (!invoiceNumber) return '0';
  const parts = invoiceNumber.split('-');
  return parts[parts.length - 1] || invoiceNumber;
}

function formatCaeExpiration(value?: string | Date | null): string | undefined {
  if (!value) return undefined;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (/^\d{8}$/.test(value)) {
    return `${value.substring(0, 4)}-${value.substring(4, 6)}-${value.substring(6, 8)}`;
  }
  return value;
}

export function buildInvoicePrintData(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  invoice: any,
  businessConfig?: BusinessConfig | null,
): PrintPayload {
  const documentCode = String(invoice.documentCode || '006').padStart(3, '0');
  const letter = getLetterFromInvoice(String(invoice.invoiceType || ''), documentCode);
  const items = parseItems(invoice.items, Number(invoice.taxRate) || 21);
  const subtotal = Number(invoice.subtotal ?? invoice.netoGravado) || 0;
  const ivaTotal = Number(invoice.tax ?? invoice.ivaTotal ?? invoice.taxAmount) || 0;
  const total = Number(invoice.total) || subtotal + ivaTotal;
  const pointOfSale = Number(invoice.pointOfSale ?? businessConfig?.defaultPOS) || 1;

  const customer: DocumentCustomer | undefined = invoice.customerName
    ? {
        name: String(invoice.customerName),
        cuit: invoice.customerDocument ? String(invoice.customerDocument) : undefined,
        document: invoice.customerDocument ? String(invoice.customerDocument) : undefined,
        condicionIva: invoice.customerTaxCondition ? String(invoice.customerTaxCondition) : undefined,
        address: invoice.customerAddress ? String(invoice.customerAddress) : undefined,
      }
    : undefined;

  return {
    company: mapCompany(businessConfig),
    customer,
    docData: {
      documentType: mapDocumentType(String(invoice.documentType || 'factura')),
      documentLetter: letter,
      documentCode,
      documentNumber: parseSequenceNumber(
        invoice.invoiceNumber ? String(invoice.invoiceNumber) : undefined,
        invoice.sequenceNumber as number | null | undefined,
      ),
      pointOfSale,
      date: new Date(String(invoice.createdAt || Date.now())),
      dueDate: invoice.paymentDueDate ? new Date(String(invoice.paymentDueDate)) : undefined,
      items,
      subtotal,
      ivaTotal,
      total,
      cae: invoice.cae ? String(invoice.cae) : undefined,
      caeExpiration: formatCaeExpiration(
        (invoice.caeExpiration as string | Date | null | undefined) ?? undefined,
      ),
      observations: invoice.observations ? String(invoice.observations) : invoice.notes ? String(invoice.notes) : undefined,
      concept: Number(invoice.concept) || 1,
      serviceStartDate: invoice.serviceStartDate ? String(invoice.serviceStartDate) : undefined,
      serviceEndDate: invoice.serviceEndDate ? String(invoice.serviceEndDate) : undefined,
      currency: invoice.currency ? String(invoice.currency) : 'ARS',
      currencyRate: Number(invoice.currencyRate) || 1,
      paymentMethod: invoice.paymentMethod ? String(invoice.paymentMethod) : undefined,
      template: 'profesional',
      printFormat: 'a4',
    },
  };
}

export function buildPosTicketPrintData(
  sale: {
    saleNumber?: string;
    date: Date | string;
    subtotal: number;
    discount?: number;
    total: number;
    paymentMethod?: string;
    cashReceived?: number;
    change?: number;
    items: Array<{
      name: string;
      quantity: number;
      price?: number;
      unitPrice?: number;
      discount?: number;
      subtotal?: number;
    }>;
  },
  businessConfig?: BusinessConfig | null,
  customer?: DocumentCustomer,
): PrintPayload {
  const items = sale.items.map((item) => ({
    name: item.name,
    quantity: item.quantity,
    unitPrice: item.price ?? item.unitPrice ?? 0,
    discount: item.discount || 0,
    subtotal: item.subtotal ?? item.quantity * (item.price ?? item.unitPrice ?? 0),
    unit: 'UNIDAD',
  }));

  return {
    company: mapCompany(businessConfig),
    customer,
    docData: {
      documentType: 'ticket',
      documentLetter: 'X',
      documentNumber: sale.saleNumber || 'SIN-NRO',
      pointOfSale: businessConfig?.defaultPOS || 1,
      date: new Date(sale.date),
      items,
      subtotal: sale.subtotal,
      discount: sale.discount,
      total: sale.total,
      paymentMethod: sale.paymentMethod,
      cashReceived: sale.cashReceived,
      change: sale.change,
      template: 'estandar',
      printFormat: 'ticket',
    },
  };
}

export function buildRemitoPrintData(
  remito: {
    invoiceNumber: string;
    pointOfSale?: number;
    customerName: string;
    customerDocument?: string;
    customerAddress?: string;
    customerTaxCondition?: string;
    items: Array<{ description?: string; name?: string; quantity: number; unit?: string }>;
    transportInfo?: string;
    observations?: string;
    notes?: string;
    createdAt?: string | Date;
  },
  businessConfig?: BusinessConfig | null,
): PrintPayload {
  const remitoItems = remito.items.map((item) => ({
    name: item.description || item.name || 'Producto',
    quantity: item.quantity,
    unit: item.unit || 'u',
  }));

  return {
    company: mapCompany(businessConfig),
    customer: {
      name: remito.customerName,
      document: remito.customerDocument,
      cuit: remito.customerDocument,
      condicionIva: remito.customerTaxCondition,
      address: remito.customerAddress,
    },
    docData: {
      documentType: 'remito',
      documentLetter: 'X',
      documentNumber: remito.invoiceNumber,
      pointOfSale: remito.pointOfSale || businessConfig?.defaultPOS || 1,
      date: new Date(remito.createdAt || Date.now()),
      items: [],
      remitoItems,
      subtotal: 0,
      total: 0,
      transportInfo: remito.transportInfo,
      observations: remito.observations || remito.notes,
      template: 'profesional',
      printFormat: 'a4',
    },
  };
}

export function buildTicketPrintData(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ticket: any,
  businessConfig?: BusinessConfig | null,
): PrintPayload {
  const items = parseItems(ticket.items);
  const subtotal = Number(ticket.subtotal) || 0;
  const total = Number(ticket.total) || subtotal;

  return {
    company: mapCompany(businessConfig),
    customer: ticket.customerName
      ? { name: String(ticket.customerName) }
      : undefined,
    docData: {
      documentType: 'ticket',
      documentLetter: 'X',
      documentNumber: String(ticket.ticketNumber || '0'),
      pointOfSale: Number(ticket.pointOfSale ?? businessConfig?.defaultPOS) || 1,
      date: new Date(String(ticket.createdAt || Date.now())),
      items,
      subtotal,
      discount: Number(ticket.discount) || 0,
      total,
      paymentMethod: ticket.paymentMethod ? String(ticket.paymentMethod) : undefined,
      cashReceived: ticket.cashReceived != null ? Number(ticket.cashReceived) : undefined,
      change: ticket.change != null ? Number(ticket.change) : undefined,
      observations: ticket.observations ? String(ticket.observations) : undefined,
      template: 'estandar',
      printFormat: 'ticket',
    },
  };
}

export function buildQuotePrintData(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  quote: any,
  businessConfig?: BusinessConfig | null,
): PrintPayload {
  const items = parseItems(quote.items);
  const subtotal = Number(quote.subtotal) || 0;
  const tax = Number(quote.tax) || 0;
  const total = Number(quote.total) || subtotal + tax;

  return {
    company: mapCompany(businessConfig),
    customer: {
      name: String(quote.customerName || 'Cliente'),
    },
    docData: {
      documentType: 'presupuesto',
      documentLetter: 'X',
      documentNumber: String(quote.quoteNumber || '0'),
      pointOfSale: businessConfig?.defaultPOS || 1,
      date: new Date(String(quote.createdAt || Date.now())),
      dueDate: quote.validUntil ? new Date(String(quote.validUntil)) : undefined,
      items,
      subtotal,
      ivaTotal: tax,
      total,
      observations: quote.notes ? String(quote.notes) : quote.terms ? String(quote.terms) : undefined,
      template: 'profesional',
      printFormat: 'a4',
    },
  };
}
