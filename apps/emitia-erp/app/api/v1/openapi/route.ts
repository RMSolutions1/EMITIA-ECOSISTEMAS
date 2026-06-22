import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'EMITIA ERP API',
    version: '1.0.0',
    description:
      'API REST de EMITIA ERP para integraciones externas. Autenticación vía sesión NextAuth o token de portal.',
    contact: { name: 'EMITIA', url: 'https://emitia.com.ar' },
  },
  servers: [{ url: '/api', description: 'API relativa al host actual' }],
  tags: [
    { name: 'branches', description: 'Sucursales' },
    { name: 'cash-sessions', description: 'Sesiones de caja' },
    { name: 'crm', description: 'Prospectos y actividades' },
    { name: 'accounting', description: 'Contabilidad' },
    { name: 'portal', description: 'Portal de clientes' },
    { name: 'ai', description: 'Asistente IA' },
    { name: 'auth', description: 'Autenticación y MFA' },
  ],
  paths: {
    '/branches': {
      get: { tags: ['branches'], summary: 'Listar sucursales', parameters: [{ name: 'companyId', in: 'query', schema: { type: 'string' } }] },
      post: { tags: ['branches'], summary: 'Crear sucursal' },
    },
    '/branches/{id}': {
      get: { tags: ['branches'], summary: 'Obtener sucursal' },
      put: { tags: ['branches'], summary: 'Actualizar sucursal' },
      delete: { tags: ['branches'], summary: 'Desactivar sucursal' },
    },
    '/cash-sessions': {
      get: { tags: ['cash-sessions'], summary: 'Listar sesiones de caja' },
      post: { tags: ['cash-sessions'], summary: 'Abrir o cerrar sesión' },
    },
    '/prospects': {
      get: { tags: ['crm'], summary: 'Listar prospectos' },
      post: { tags: ['crm'], summary: 'Crear prospecto' },
    },
    '/activities': {
      get: { tags: ['crm'], summary: 'Listar actividades CRM' },
      post: { tags: ['crm'], summary: 'Crear actividad' },
    },
    '/reconciliation': {
      get: { tags: ['accounting'], summary: 'Listar conciliaciones bancarias' },
      post: { tags: ['accounting'], summary: 'Subir extracto o matchear movimientos' },
    },
    '/accounting/balance': {
      get: { tags: ['accounting'], summary: 'Balance general' },
    },
    '/accounting/ledger': {
      get: { tags: ['accounting'], summary: 'Libro mayor' },
    },
    '/portal/invoices': {
      get: { tags: ['portal'], summary: 'Facturas del cliente (Bearer portal token)' },
    },
    '/portal/payments': {
      get: { tags: ['portal'], summary: 'Pagos del portal' },
      post: { tags: ['portal'], summary: 'Login portal o iniciar pago' },
    },
    '/ai/chat': {
      get: { tags: ['ai'], summary: 'Historial de conversaciones IA' },
      post: { tags: ['ai'], summary: 'Chat RAG asistente de negocios' },
    },
    '/auth/mfa/setup': {
      post: { tags: ['auth'], summary: 'Generar secreto TOTP y QR' },
    },
    '/auth/mfa/verify': {
      post: { tags: ['auth'], summary: 'Verificar y habilitar MFA' },
    },
    '/auth/mfa/disable': {
      post: { tags: ['auth'], summary: 'Deshabilitar MFA' },
    },
    '/automations': {
      get: { tags: ['branches'], summary: 'Listar reglas de automatización' },
      post: { tags: ['branches'], summary: 'Crear regla' },
    },
    '/stock/lots': {
      get: { tags: ['branches'], summary: 'Lotes de stock (FIFO)' },
      post: { tags: ['branches'], summary: 'Registrar lote' },
    },
  },
  components: {
    securitySchemes: {
      sessionAuth: { type: 'apiKey', in: 'cookie', name: 'next-auth.session-token' },
      portalBearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
  },
  security: [{ sessionAuth: [] }],
};

export async function GET() {
  return NextResponse.json(openApiSpec, {
    headers: {
      'Cache-Control': 'public, max-age=3600',
      'X-OpenAPI-Version': '3.0.3',
    },
  });
}
