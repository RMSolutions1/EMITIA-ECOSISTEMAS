import prisma from '@/lib/db';
import { checkServerStatus, getAFIPCredentials } from '@/lib/afip';

export interface IntegrationHealthItem {
  ok: boolean;
  message: string;
  details?: Record<string, unknown>;
}

export interface IntegrationsHealthReport {
  database: IntegrationHealthItem;
  afip: IntegrationHealthItem;
  ai: IntegrationHealthItem;
  mercadopago: IntegrationHealthItem;
  email: IntegrationHealthItem;
  checkedAt: string;
}

function hasAnyAIProvider(): boolean {
  return !!(
    process.env.OPENAI_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.ANTHROPIC_API_KEY ||
    process.env.ABACUSAI_API_KEY
  );
}

export async function checkIntegrations(): Promise<IntegrationsHealthReport> {
  const report: IntegrationsHealthReport = {
    database: { ok: false, message: 'Sin verificar' },
    afip: { ok: false, message: 'Sin verificar' },
    ai: { ok: false, message: 'Sin verificar' },
    mercadopago: { ok: false, message: 'Sin verificar' },
    email: { ok: false, message: 'Sin verificar' },
    checkedAt: new Date().toISOString(),
  };

  try {
    await prisma.$queryRaw`SELECT 1`;
    report.database = { ok: true, message: 'PostgreSQL conectado' };
  } catch (err) {
    report.database = {
      ok: false,
      message: 'Error de conexión a base de datos',
      details: { error: (err as Error).message },
    };
  }

  try {
    getAFIPCredentials();
    const status = await checkServerStatus();
    const allUp = [status.appServer, status.dbServer, status.authServer].every((s) => s === 'OK');
    report.afip = {
      ok: allUp,
      message: allUp ? 'WSFE operativo' : 'WSFE con advertencias',
      details: status,
    };
  } catch (err) {
    report.afip = {
      ok: false,
      message: 'AFIP no configurado o inaccesible',
      details: { error: (err as Error).message },
    };
  }

  report.ai = hasAnyAIProvider()
    ? { ok: true, message: 'Proveedor IA configurado', details: { provider: process.env.AI_PROVIDER || 'auto' } }
    : { ok: false, message: 'Falta OPENAI_API_KEY, GEMINI_API_KEY, ANTHROPIC_API_KEY o ABACUSAI_API_KEY' };

  try {
    const mpCount = await prisma.apiConfiguration.count({
      where: { provider: 'mercadopago', isActive: true },
    });
    report.mercadopago = mpCount > 0
      ? { ok: true, message: `${mpCount} integración(es) MercadoPago activa(s)` }
      : { ok: false, message: 'MercadoPago no configurado en ninguna empresa' };
  } catch (err) {
    report.mercadopago = { ok: false, message: (err as Error).message };
  }

  report.email = process.env.ABACUSAI_API_KEY && process.env.WEB_APP_ID
    ? { ok: true, message: 'Abacus email configurado' }
    : { ok: false, message: 'Faltan ABACUSAI_API_KEY o WEB_APP_ID para emails' };

  return report;
}
