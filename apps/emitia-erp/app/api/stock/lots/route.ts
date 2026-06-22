import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { createAuditLog } from '@/lib/audit-log';
import { PERMISSIONS } from '@/lib/rbac';
import { withTenant } from '@/lib/middleware-api';

export const dynamic = 'force-dynamic';

export const GET = withTenant(
  async (req, ctx, _params) => {
    try {
      if (!ctx.companyId) {
        return NextResponse.json({ error: 'Sin empresa' }, { status: 403 });
      }

      const { searchParams } = new URL(req.url);
      const productId = searchParams.get('productId');
      const warehouseId = searchParams.get('warehouseId');
      const availableOnly = searchParams.get('availableOnly') !== 'false';

      const products = await prisma.product.findMany({
        where: {
          companyId: ctx.companyId,
          ...(productId ? { id: productId } : {}),
        },
        select: { id: true },
      });

      const productIds = products.map((p) => p.id);
      if (productIds.length === 0) {
        return NextResponse.json({ lots: [], fifoSummary: [] });
      }

      const lots = await prisma.stockLot.findMany({
        where: {
          productId: { in: productIds },
          ...(warehouseId ? { warehouseId } : {}),
          ...(availableOnly ? { quantity: { gt: 0 } } : {}),
        },
        include: {
          product: { select: { id: true, name: true, sku: true, companyId: true } },
          warehouse: { select: { id: true, name: true, code: true } },
        },
        orderBy: [{ expiryDate: 'asc' }, { createdAt: 'asc' }],
      });

      const fifoSummary = lots.reduce<
        Record<string, { productId: string; productName: string; totalQty: number; totalCost: number; layers: number }>
      >((acc, lot) => {
        const key = `${lot.productId}:${lot.warehouseId}`;
        if (!acc[key]) {
          acc[key] = {
            productId: lot.productId,
            productName: lot.product.name,
            totalQty: 0,
            totalCost: 0,
            layers: 0,
          };
        }
        acc[key].totalQty += lot.quantity;
        acc[key].totalCost += lot.quantity * lot.cost;
        acc[key].layers += 1;
        return acc;
      }, {});

      return NextResponse.json({
        lots,
        fifoSummary: Object.values(fifoSummary).map((s) => ({
          ...s,
          avgCost: s.totalQty > 0 ? s.totalCost / s.totalQty : 0,
        })),
      });
    } catch (error) {
      console.error('Error stock lots GET:', error);
      return NextResponse.json({ error: 'Error al obtener lotes' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.INVENTORY_VIEW },
);

export const POST = withTenant(
  async (req, ctx, _params) => {
    try {
      if (!ctx.companyId) {
        return NextResponse.json({ error: 'Sin empresa' }, { status: 403 });
      }

      const body = await req.json();
      const { productId, warehouseId, lotNumber, quantity, cost, expiryDate } = body;

      if (!productId || !warehouseId || !lotNumber?.trim()) {
        return NextResponse.json(
          { error: 'productId, warehouseId y lotNumber requeridos' },
          { status: 400 },
        );
      }

      const product = await prisma.product.findFirst({
        where: { id: productId, companyId: ctx.companyId },
      });

      if (!product) {
        return NextResponse.json({ error: 'Producto no encontrado' }, { status: 404 });
      }

      const warehouse = await prisma.warehouse.findFirst({
        where: { id: warehouseId, companyId: ctx.companyId },
      });

      if (!warehouse) {
        return NextResponse.json({ error: 'Depósito no encontrado' }, { status: 404 });
      }

      const qty = Number(quantity) || 0;
      if (qty <= 0) {
        return NextResponse.json({ error: 'quantity debe ser mayor a 0' }, { status: 400 });
      }

      const lot = await prisma.stockLot.upsert({
        where: {
          productId_warehouseId_lotNumber: {
            productId,
            warehouseId,
            lotNumber: lotNumber.trim(),
          },
        },
        create: {
          productId,
          warehouseId,
          lotNumber: lotNumber.trim(),
          quantity: qty,
          cost: Number(cost) || 0,
          expiryDate: expiryDate ? new Date(expiryDate) : null,
        },
        update: {
          quantity: { increment: qty },
          cost: cost != null ? Number(cost) : undefined,
          expiryDate: expiryDate ? new Date(expiryDate) : undefined,
        },
        include: {
          product: { select: { id: true, name: true, sku: true } },
          warehouse: { select: { id: true, name: true, code: true } },
        },
      });

      await prisma.product.update({
        where: { id: productId },
        data: { stock: { increment: qty } },
      });

      await createAuditLog({
        companyId: ctx.companyId,
        userId: ctx.user.id,
        action: 'create',
        entity: 'stock_lot',
        entityId: lot.id,
        newData: lot,
        ipAddress: ctx.ip,
        userAgent: ctx.userAgent,
      });

      return NextResponse.json(lot, { status: 201 });
    } catch (error) {
      console.error('Error stock lots POST:', error);
      return NextResponse.json({ error: 'Error al registrar lote' }, { status: 500 });
    }
  },
  { permission: PERMISSIONS.INVENTORY_MANAGE },
);
