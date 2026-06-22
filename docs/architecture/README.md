# Arquitectura EMITIA Ecosystem

Visión general del monorepo multi-servicio para ERP fiscal argentino (AFIP), POS, portales y administración.

## Diagrama de alto nivel

```mermaid
flowchart TB
    subgraph clients [Clientes]
        Browser[Browser / PWA]
        POS[Terminal POS]
    end

    subgraph edge [Edge]
        Nginx[Nginx vhosts]
        CF[Cloudflare DNS]
    end

    subgraph apps [Apps — pnpm monorepo]
        ERP[emitia-erp Next.js 15]
    end

    subgraph services [Servicios PHP]
        Queue[queue-worker Laravel 12]
        Reverb[realtime Laravel Reverb]
    end

    subgraph data [Datos]
        PG[(PostgreSQL 16)]
        Redis[(Redis 7)]
        S3[(S3 Backups)]
    end

    subgraph external [Externos]
        AFIP[AFIP WSAA/WSFE]
        MP[Mercado Pago]
    end

    CF --> Nginx
    Browser --> Nginx
    POS --> Nginx
    Nginx --> ERP
    Nginx --> Reverb
    ERP --> PG
    ERP --> Redis
    ERP --> AFIP
    ERP --> MP
    Queue --> ERP
    Queue --> Redis
    Reverb --> Redis
    Backup[cron backup.sh] --> PG
    Backup --> S3
```

## Subdominios

| Host | Propósito |
|------|-----------|
| `emitia.com.ar` | Landing y marketing |
| `app.emitia.com.ar` | ERP principal (facturación, contabilidad, inventario) |
| `pos.emitia.com.ar` | Punto de venta |
| `clientes.emitia.com.ar` | Portal de clientes |
| `proveedores.emitia.com.ar` | Portal de proveedores |
| `admin.emitia.com.ar` | Administración de plataforma |
| `api.emitia.com.ar` | API REST, webhooks y WebSocket Reverb |

Todos los subdominios de aplicación enrutan al mismo proceso Next.js (`emitia-erp` en puerto 3000). El enrutamiento por tenant/host se resuelve en middleware de la app.

## Estructura del monorepo

```
EMITIA-ECOSYSTEM/
├── apps/
│   └── emitia-erp/          # Next.js 15 + Prisma + NextAuth
├── services/
│   ├── queue-worker/        # Jobs Laravel (facturas recurrentes)
│   └── realtime/            # Laravel Reverb (WebSockets)
├── infrastructure/
│   ├── docker/              # Postgres + Redis local
│   ├── nginx/               # Vhosts producción
│   └── cloudpanel/          # deploy.sh, backup.sh
├── deploy/
│   └── github-actions/      # CI y deploy SSH
├── database/
│   └── diagrams/            # ER diagrams
└── docs/                    # Documentación
```

## Stack tecnológico

| Capa | Tecnología |
|------|------------|
| Frontend | Next.js 15, React 18, Tailwind, Radix UI |
| Backend app | Next.js API Routes, Prisma ORM |
| Auth | NextAuth.js, RBAC por rol/empresa |
| Base de datos | PostgreSQL 16 (multi-tenant por `companyId`) |
| Cache / colas | Redis 7, Laravel Queue |
| Tiempo real | Laravel Reverb |
| Fiscal | AFIP WSAA, WSFEv1, Padrón |
| Pagos | Mercado Pago |
| Deploy | CloudPanel, PM2, Ubuntu 24.04 |
| CI/CD | GitHub Actions |

## Multi-tenancy

Cada registro de negocio incluye `companyId`. Los usuarios pertenecen a una `Company` y opcionalmente a una `Branch`. Los roles (`superadmin`, `company_admin`, `user`, `seller`, `accountant`) controlan acceso vía RBAC.

Los certificados AFIP se almacenan cifrados en `Company.afipCertificate` / `afipPrivateKey`, nunca en el filesystem del repo.

## Jobs y cron

1. **Laravel queue-worker** — despacha `ProcessRecurringInvoices` diariamente.
2. **ERP cron** — `GET /api/cron/recurring-invoices?secret=CRON_SECRET` procesa recurrentes vencidas.
3. **backup.sh** — `pg_dump` comprimido a S3 con retención configurable.

## Entornos

| Entorno | Infra |
|---------|-------|
| Local | `docker compose -f infrastructure/docker/docker-compose.yml up -d` |
| CI | GitHub Actions + Postgres/Redis efímeros |
| Producción | CloudPanel VPS, Nginx, PM2, Let's Encrypt |

## Seguridad

- Secretos en `.env` (nunca en git): ver `.gitignore`
- Claves AFIP: `*.key`, `.afip-cache/` ignorados
- Cron protegido con `CRON_SECRET`
- Webhooks Mercado Pago con validación de firma
- Admin opcionalmente restringido por IP en nginx

## Referencias

- [Diagrama ER](../database/diagrams/er-diagram.md)
- [Documentación API](../api/README.md)
- [Nginx vhosts](../infrastructure/nginx/emitia.conf)
- [Deploy CloudPanel](../infrastructure/cloudpanel/deploy.sh)
