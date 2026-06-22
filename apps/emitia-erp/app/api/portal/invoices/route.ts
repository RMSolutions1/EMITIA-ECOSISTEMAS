import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { withPortalAuth } from '@/lib/middleware-api';

export const dynamic = 'force-dynamic';

export const GET = withPortalAuth(async (req, ctx, _params) => {
  try {
    if (ctx.portalUser.type !== 'customer' || !ctx.portalUser.customerId) {
      return NextResponse.json({ error: 'Acceso solo para clientes' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 100);

    const invoices = await prisma.invoice.findMany({
      where: {
        companyId: ctx.portalUser.companyId,
        customerId: ctx.portalUser.customerId,
        ...(status ? { status } : {}),
      },
      select: {
        id: true,
        invoiceNumber: true,
        invoiceType: true,
        documentType: true,
        customerName: true,
        subtotal: true,
        tax: true,
        total: true,
        status: true,
        cae: true,
        caeExpiration: true,
        paymentDueDate: true,
        pdfUrl: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    const totals = {
      count: invoices.length,
      pending: invoices.filter((i) => i.status === 'pendiente').length,
      totalAmount: invoices.reduce((s, i) => s + i.total, 0),
    };

    return NextResponse.json({ invoices, totals });
  } catch (error) {
    console.error('Error portal invoices:', error);
    return NextResponse.json({ error: 'Error al obtener facturas' }, { status: 500 });
  }
});
