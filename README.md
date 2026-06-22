# EMITIA ECOSYSTEM

Monorepo empresarial SaaS para Argentina — ERP, facturación ARCA/AFIP, POS, CRM, tesorería y portales B2B.

## Estructura

```
apps/
  emitia-erp/         Core ERP + API (puerto 3000)
  emitia-admin/       Panel plataforma (3001)
  emitia-landing/     Marketing (3002)
  emitia-pos/         Punto de venta (3003)
  emitia-clientes/    Portal clientes (3004)
  emitia-proveedores/ Portal proveedores (3005)
  emitia-mobile/      Flutter MVP
packages/
  database/           Prisma schema compartido
  afip-sdk/           WSAA, WSFE, padrón A13
  api-contracts/      OpenAPI v1
services/
  queue-worker/       Laravel 12 — jobs async
  realtime/           Laravel Reverb stub
infrastructure/
  docker/             PostgreSQL 16 + Redis 7
  nginx/              Vhosts subdominios
  cloudpanel/         Deploy Ubuntu 24.04
```

## Inicio rápido

```powershell
# 1. Infraestructura local
docker compose -f infrastructure/docker/docker-compose.yml up -d

# 2. ERP principal
cd apps/emitia-erp
cp .env.example .env.local
npm install --legacy-peer-deps
npx prisma migrate dev
npx prisma db seed
npm run dev
```

## Build verificado

```powershell
cd apps/emitia-erp
npm run build
```

## Documentación

- [Arquitectura](docs/architecture/README.md)
- [API](docs/api/README.md)
- [Diagrama ER](database/diagrams/er-diagram.md)

## Subdominios producción

| Subdominio | App |
|------------|-----|
| app.* | emitia-erp |
| api.* | emitia-erp /api |
| admin.* | emitia-admin |
| pos.* | emitia-pos |
| clientes.* | emitia-clientes |
| proveedores.* | emitia-proveedores |
| dominio.com | emitia-landing |
