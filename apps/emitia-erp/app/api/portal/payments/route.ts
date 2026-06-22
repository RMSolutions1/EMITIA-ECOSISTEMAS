import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { authenticatePortalUser, withPortalAuth } from '@/lib/middleware-api';

export const dynamic = 'force-dynamic';

export const GET = withPortalAuth(async (req, ctx, _params) => {
  try {
    if (ctx.portalUser.type !== 'customer') {
      return NextResponse.json({ error: 'Acceso solo para clientes' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const invoiceId = searchParams.get('invoiceId');
    const limit = Math.min(parseInt(searchParams.get('limit') || '50', 10), 100);

    const payments = await prisma.paymentTransaction.findMany({
      where: {
        ...(invoiceId ? {} : {}),
        payerEmail: ctx.portalUser.email,
        status: { in: ['approved', 'pending', 'in_process'] },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    if (ctx.portalUser.customerId) {
      const sales = await prisma.sale.findMany({
        where: { companyId: ctx.portalUser.companyId, customerId: ctx.portalUser.customerId },
        select: { id: true },
      });
      const saleIds = sales.map((s) => s.id);

      const salePayments = await prisma.paymentTransaction.findMany({
        where: { saleId: { in: saleIds } },
        orderBy: { createdAt: 'desc' },
        take: limit,
      });

      const merged = [...payments, ...salePayments].sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
      );

      return NextResponse.json(merged.slice(0, limit));
    }

    return NextResponse.json(payments);
  } catch (error) {
    console.error('Error portal payments GET:', error);
    return NextResponse.json({ error: 'Error al obtener pagos' }, { status: 500 });
  }
});

export const POST = async (req: Request) => {
  try {
    const body = await req.json();
    const { companyId, email, password, invoiceId, amount, provider } = body;

    if (companyId && email && password && !invoiceId) {
      const auth = await authenticatePortalUser(companyId, email, password);
      if (!auth) {
        return NextResponse.json({ error: 'Credenciales inválidas' }, { status: 401 });
      }
      return NextResponse.json({ token: auth.token, portalUser: auth.portalUser });
    }

    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Autenticación requerida (Bearer token o login con companyId/email/password)' },
        { status: 401 },
      );
    }

    const portalCtx = await import('@/lib/middleware-api').then((m) => m.buildPortalContext(req));
    if (portalCtx instanceof NextResponse) return portalCtx;

    if (!invoiceId) {
      return NextResponse.json({ error: 'invoiceId requerido para iniciar pago' }, { status: 400 });
    }

    const invoice = await prisma.invoice.findFirst({
      where: {
        id: invoiceId,
        companyId: portalCtx.portalUser.companyId,
        customerId: portalCtx.portalUser.customerId || undefined,
      },
    });

    if (!invoice) {
      return NextResponse.json({ error: 'Factura no encontrada' }, { status: 404 });
    }

    const paymentAmount = amount != null ? Number(amount) : invoice.total;

    const payment = await prisma.paymentTransaction.create({
      data: {
        provider: provider || 'mercadopago',
        amount: paymentAmount,
        currency: invoice.currency || 'ARS',
        status: 'pending',
        payerEmail: portalCtx.portalUser.email,
        metadata: JSON.stringify({ invoiceId: invoice.id, portalUserId: portalCtx.portalUser.id }),
      },
    });

    return NextResponse.json(
      {
        payment,
        message: 'Pago registrado. Integración con MercadoPago pendiente de checkout.',
      },
      { status: 201 },
    );
  } catch (error) {
    console.error('Error portal payments POST:', error);
    return NextResponse.json({ error: 'Error al procesar pago' }, { status: 500 });
  }
};
