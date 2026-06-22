import prisma from '@/lib/db';
import { requestCAEForInvoice } from '@/lib/afip/request-cae-from-invoice';

function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

function nextEmissionFromFrequency(current: Date, frequency: string): Date {
  switch (frequency) {
    case 'bimonthly':
      return addMonths(current, 2);
    case 'quarterly':
      return addMonths(current, 3);
    case 'semiannual':
      return addMonths(current, 6);
    case 'annual':
      return addMonths(current, 12);
    case 'monthly':
    default:
      return addMonths(current, 1);
  }
}

export async function processRecurringInvoice(id: string) {
  const recurring = await prisma.recurringInvoice.findUnique({ where: { id } });
  if (!recurring) return { success: false, error: 'Recurrente no encontrada' };
  if (!recurring.isActive) return { success: false, error: 'Recurrente inactiva' };

  const company = await prisma.company.findUnique({ where: { id: recurring.companyId } });
  if (!company) return { success: false, error: 'Empresa no encontrada' };

  const pos = recurring.pointOfSale || company.defaultPOS || 1;
  const sequenceNumber = company.nextInvoiceNum || 1;
  const invoiceNumber = `${String(pos).padStart(4, '0')}-${String(sequenceNumber).padStart(8, '0')}`;

  const invoice = await prisma.invoice.create({
    data: {
      companyId: recurring.companyId,
      invoiceNumber,
      invoiceType: recurring.invoiceType,
      documentCode: recurring.documentCode,
      documentType: 'factura',
      pointOfSale: pos,
      sequenceNumber,
      concept: recurring.concept,
      customerId: recurring.customerId,
      customerName: recurring.customerName,
      customerDocument: recurring.customerDocument,
      customerTaxCondition: recurring.customerTaxCondition,
      customerAddress: recurring.customerAddress,
      subtotal: recurring.subtotal,
      taxNetAmount: recurring.subtotal,
      tax: recurring.tax,
      total: recurring.total,
      items: recurring.items as object,
      observations: recurring.observations,
      status: 'pendiente',
    },
  });

  const caeResult = await requestCAEForInvoice(invoice.id, { companyId: recurring.companyId });

  const nextDate = nextEmissionFromFrequency(new Date(), recurring.frequency);
  await prisma.recurringInvoice.update({
    where: { id: recurring.id },
    data: {
      lastEmissionDate: new Date(),
      nextEmissionDate: nextDate,
      totalEmitted: { increment: 1 },
    },
  });

  return {
    success: caeResult.success,
    invoiceId: invoice.id,
    invoiceNumber: caeResult.invoiceNumber || invoice.invoiceNumber,
    cae: caeResult.cae,
    error: caeResult.error,
  };
}

export async function processDueRecurringInvoices(companyId?: string) {
  const now = new Date();
  const due = await prisma.recurringInvoice.findMany({
    where: {
      isActive: true,
      nextEmissionDate: { lte: now },
      ...(companyId ? { companyId } : {}),
      OR: [{ endDate: null }, { endDate: { gte: now } }],
    },
    take: 50,
  });

  const results = [];
  for (const recurring of due) {
    try {
      const result = await processRecurringInvoice(recurring.id);
      results.push({ id: recurring.id, ...result });
    } catch (err) {
      results.push({
        id: recurring.id,
        success: false,
        error: (err as Error).message,
      });
    }
  }

  return {
    processed: results.length,
    success: results.filter((r) => r.success).length,
    failed: results.filter((r) => !r.success).length,
    results,
  };
}
