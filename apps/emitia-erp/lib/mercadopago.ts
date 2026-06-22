import crypto from 'crypto';
import prisma from '@/lib/db';
import { decrypt } from '@/lib/encryption';

export interface MPCredentials {
  accessToken: string;
  publicKey?: string;
  environment: 'sandbox' | 'production';
  mpUserId?: string;
  mpPosId?: string;
}

interface MPMetadata {
  mpUserId?: string;
  mpPosId?: string;
  userId?: string;
  posId?: string;
}

function parseMetadata(raw?: string | null): MPMetadata {
  if (!raw) return {};
  try {
    return JSON.parse(raw) as MPMetadata;
  } catch {
    return {};
  }
}

export async function getMPCredentials(companyId?: string | null): Promise<MPCredentials | null> {
  if (!companyId) return null;

  const config = await prisma.apiConfiguration.findFirst({
    where: { companyId, provider: 'mercadopago', isActive: true },
  });

  if (!config?.accessToken) return null;

  let accessToken = config.accessToken;
  try {
    accessToken = decrypt(config.accessToken);
  } catch {
    // token may be stored in plain text during migration
  }

  const metadata = parseMetadata(config.metadata);

  return {
    accessToken,
    publicKey: config.publicKey || undefined,
    environment: config.environment === 'production' ? 'production' : 'sandbox',
    mpUserId: metadata.mpUserId || metadata.userId,
    mpPosId: metadata.mpPosId || metadata.posId,
  };
}

async function mpFetch(path: string, options: RequestInit, companyId?: string | null) {
  const credentials = await getMPCredentials(companyId);
  if (!credentials) throw new Error('MercadoPago no configurado');

  const baseUrl = 'https://api.mercadopago.com';
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${credentials.accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.error || `MercadoPago error ${res.status}`);
  }
  return data;
}

export async function createMPPreference(
  body: Record<string, unknown>,
  companyId?: string | null,
) {
  return mpFetch('/checkout/preferences', { method: 'POST', body: JSON.stringify(body) }, companyId);
}

export async function createMPQRPayment(
  body: {
    amount: number;
    description: string;
    external_reference: string;
  },
  companyId?: string | null,
) {
  const credentials = await getMPCredentials(companyId);
  if (!credentials?.mpUserId || !credentials?.mpPosId) {
    throw new Error('Configure User ID y POS ID de MercadoPago');
  }

  return mpFetch(
    `/instore/orders/qr/seller/collectors/${credentials.mpUserId}/pos/${credentials.mpPosId}/qrs`,
    {
      method: 'POST',
      body: JSON.stringify({
        external_reference: body.external_reference,
        title: body.description.slice(0, 200),
        description: body.description.slice(0, 200),
        total_amount: body.amount,
        items: [
          {
            title: body.description.slice(0, 200),
            unit_price: body.amount,
            quantity: 1,
            unit_measure: 'unit',
            total_amount: body.amount,
          },
        ],
      }),
    },
    companyId,
  );
}

export async function getMPPayment(paymentId: string | number, companyId?: string | null) {
  return mpFetch(`/v1/payments/${paymentId}`, { method: 'GET' }, companyId);
}

export async function getMPMerchantOrder(orderId: string, companyId?: string | null) {
  return mpFetch(`/merchant_orders/${orderId}`, { method: 'GET' }, companyId);
}

export async function getMPWebhookSecret(companyId?: string | null): Promise<string | null> {
  if (process.env.MERCADOPAGO_WEBHOOK_SECRET) {
    return process.env.MERCADOPAGO_WEBHOOK_SECRET;
  }

  if (!companyId) return null;

  const config = await prisma.apiConfiguration.findFirst({
    where: { companyId, provider: 'mercadopago', isActive: true },
    select: { webhookSecret: true },
  });

  if (!config?.webhookSecret) return null;

  try {
    return decrypt(config.webhookSecret);
  } catch {
    return config.webhookSecret;
  }
}

export function verifyMPWebhookSignature(
  xSignature: string | null,
  xRequestId: string | null,
  dataId: string,
  secret: string,
): boolean {
  if (!xSignature || !secret) return false;

  const parts = xSignature.split(',').reduce<Record<string, string>>((acc, part) => {
    const [key, value] = part.split('=');
    if (key && value) acc[key.trim()] = value.trim();
    return acc;
  }, {});

  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;

  const manifest = `id:${dataId};request-id:${xRequestId || ''};ts:${ts};`;
  const expected = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
  return expected === v1;
}
