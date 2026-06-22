# Documentación API — EMITIA ERP

Base URL producción: `https://api.emitia.com.ar`  
Base URL app: `https://app.emitia.com.ar`

Todas las rutas bajo `/api/*` del app Next.js. Autenticación vía sesión NextAuth (cookie) o API key configurada en integraciones.

## Autenticación

### Sesión (browser)

```http
POST /api/auth/signin
Content-Type: application/json

{ "email": "user@empresa.com", "password": "..." }
```

La sesión se mantiene con cookie `next-auth.session-token`.

### API Key (integraciones)

```http
GET /api/invoices
Authorization: Bearer <API_KEY>
X-Company-Id: <companyId>
```

Las claves se gestionan en `POST /api/config/api-keys`.

## Convenciones

| Aspecto | Valor |
|---------|-------|
| Formato | JSON |
| Codificación | UTF-8 |
| Fechas | ISO 8601 (`2026-06-22T15:00:00.000Z`) |
| Moneda | ARS (decimales con punto) |
| Paginación | `?page=1&limit=50` donde aplique |
| Errores | `{ "error": "mensaje" }` + código HTTP |

## Health

```http
GET /api/health/db
```

Respuesta `200`: `{ "ok": true, "database": "connected" }`

## Facturación

### Listar facturas

```http
GET /api/invoices?status=emitida&from=2026-01-01&to=2026-06-30
```

### Crear factura

```http
POST /api/invoices
Content-Type: application/json

{
  "invoiceType": "A",
  "documentCode": 1,
  "customerId": "clx...",
  "items": [
    { "productId": "clx...", "quantity": 2, "unitPrice": 1000, "taxRate": 21 }
  ]
}
```

### Solicitar CAE (AFIP)

```http
POST /api/invoices/{id}/request-cae
```

### Enviar por email

```http
POST /api/invoices/send-email
Content-Type: application/json

{ "invoiceId": "clx...", "to": "cliente@mail.com" }
```

## Facturas recurrentes

### CRUD

```http
GET    /api/recurring-invoices
POST   /api/recurring-invoices
GET    /api/recurring-invoices/{id}
PATCH  /api/recurring-invoices/{id}
DELETE /api/recurring-invoices/{id}
```

Campos clave: `frequency` (`monthly`|`bimonthly`|`quarterly`|`semiannual`|`annual`), `nextEmissionDate`, `isActive`, `items`.

### Procesar manualmente

```http
POST /api/recurring-invoices/process
X-Cron-Secret: <CRON_SECRET>
Content-Type: application/json

{ "recurringInvoiceId": "clx..." }
```

### Cron diario (interno)

```http
GET /api/cron/recurring-invoices?secret=<CRON_SECRET>
```

Respuesta:

```json
{
  "ok": true,
  "timestamp": "2026-06-22T03:00:00.000Z",
  "processed": 12,
  "success": 11,
  "failed": 1,
  "results": []
}
```

## AFIP

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/afip/status` | Estado conexión AFIP |
| POST | `/api/afip/auth` | Renovar ticket WSAA |
| GET | `/api/afip/voucher-types` | Tipos de comprobante |
| GET | `/api/afip/last-voucher?pos=1&type=1` | Último número |
| POST | `/api/afip/invoice` | Emisión directa WSFE |
| GET | `/api/afip/consult?cae=...` | Consulta comprobante |

## Clientes y proveedores

```http
GET    /api/customers
POST   /api/customers
GET    /api/customers/{id}
PATCH  /api/customers/{id}
GET    /api/customers/lookup-document?document=20123456789

GET    /api/suppliers
POST   /api/suppliers
```

## Inventario

```http
GET  /api/warehouses
GET  /api/movements?warehouseId=...
POST /api/inventory/adjustments
GET  /api/inventory/value
POST /api/inventory/import-document
```

## Ventas y POS

```http
GET  /api/sales
POST /api/sales
POST /api/pos/invoice
GET  /api/tickets
POST /api/tickets
```

## Contabilidad

```http
GET  /api/chart-accounts
POST /api/chart-accounts
GET  /api/journal-entries
POST /api/journal-entries
GET  /api/libro-iva?period=2026-06
```

## Tesorería

```http
GET  /api/checks
POST /api/payment-orders
GET  /api/bancos/conciliacion  → ver app routes
```

## Pagos (Mercado Pago)

```http
POST /api/payments/mercadopago
GET  /api/payments/mercadopago/status?id=...
POST /api/payments/mercadopago/webhook   # IPN Mercado Pago
```

## Admin (superadmin)

```http
GET  /api/admin/companies
GET  /api/admin/stats
GET  /api/admin/health
GET  /api/admin/users
```

Requiere rol `superadmin`.

## Webhooks entrantes

| Origen | Ruta | Validación |
|--------|------|------------|
| Mercado Pago | `/api/payments/mercadopago/webhook` | Firma x-signature |
| Cron recurrentes | `/api/cron/recurring-invoices` | Query `secret` |

## Códigos de error comunes

| HTTP | Significado |
|------|-------------|
| 400 | Payload inválido |
| 401 | No autenticado / secret incorrecto |
| 403 | Sin permiso RBAC |
| 404 | Recurso no encontrado |
| 409 | Conflicto (ej. numeración duplicada) |
| 422 | Validación de negocio (plan, límite) |
| 500 | Error interno |

## Rate limiting

Endpoints públicos y de lookup aplican rate limit por IP (ver `lib/rate-limit.ts`). Respuesta `429` con header `Retry-After`.

## OpenAPI

Generación futura desde rutas Next.js. Mientras tanto, el esquema Prisma en `apps/emitia-erp/prisma/schema.prisma` es la fuente de verdad para entidades.
