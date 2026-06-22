# EMITIA ERP — Diagrama entidad-relación

Esquema simplificado del modelo multi-tenant PostgreSQL (Prisma). Ver `apps/emitia-erp/prisma/schema.prisma` para el esquema completo.

```mermaid
erDiagram
    Company ||--o{ Branch : has
    Company ||--o{ User : employs
    Company ||--o{ Customer : serves
    Company ||--o{ Supplier : buys_from
    Company ||--o{ Product : owns
    Company ||--o{ Invoice : issues
    Company ||--o{ RecurringInvoice : schedules
    Company ||--o{ Warehouse : stores
    Company ||--o{ ChartAccount : accounts
    Company ||--o{ BankAccount : banks

    User ||--o{ Session : has
    User ||--o{ Account : oauth
    User }o--o| Branch : assigned_to

    Customer ||--o{ Invoice : billed
    Customer ||--o{ Quote : receives
    Customer ||--o{ Sale : purchases
    Customer ||--o| CustomerAccount : ledger

    Supplier ||--o{ PurchaseOrder : supplies
    Supplier ||--o| SupplierAccount : ledger

    Category ||--o{ Product : categorizes
    Product ||--o{ StockMovement : tracks
    Product ||--o{ SaleItem : sold_in
    Product ||--o{ Invoice : line_items

    Warehouse ||--o{ StockMovement : contains
    Warehouse ||--o{ StockLot : lots

    Invoice }o--o| Customer : for
    Invoice }o--o| Sale : from_sale
    RecurringInvoice }o--|| Customer : for

    Sale ||--o{ SaleItem : contains
    Sale }o--o| Branch : at
    Sale }o--o| User : by

    Quote ||--o{ QuoteItem : contains
    Quote }o--o| Customer : for

    PurchaseOrder ||--o{ PurchaseOrderItem : contains
    PurchaseOrder }o--|| Supplier : from

    ChartAccount ||--o{ JournalEntryLine : posts
    JournalEntry ||--o{ JournalEntryLine : has

    BankAccount ||--o{ BankMovement : records
    BankAccount ||--o{ BankReconciliation : reconciles
    BankReconciliation ||--o{ BankReconciliationItem : items

    CashRegister ||--o{ CashSession : opens
    CashRegister }o--|| Branch : at

    PipelineStage ||--o{ Prospect : stages
    Prospect ||--o{ Activity : logs
    User ||--o{ Activity : performs

    PortalUser }o--|| Customer : portal_access
    PortalUser }o--|| Supplier : portal_access

    Company {
        string id PK
        string name
        string cuit UK
        string plan
        string afipEnvironment
        int nextInvoiceNum
    }

    User {
        string id PK
        string email UK
        string role
        string companyId FK
    }

    Customer {
        string id PK
        string companyId FK
        string documentNumber
        string taxCondition
    }

    Product {
        string id PK
        string companyId FK
        string sku
        float price
        float stock
    }

    Invoice {
        string id PK
        string companyId FK
        string invoiceNumber
        string cae
        float total
        string status
    }

    RecurringInvoice {
        string id PK
        string companyId FK
        string frequency
        datetime nextEmissionDate
        boolean isActive
    }

    Sale {
        string id PK
        string companyId FK
        float total
        string paymentMethod
    }

    JournalEntry {
        string id PK
        string companyId FK
        datetime date
        string description
    }
```

## Dominios del modelo

| Dominio | Modelos principales |
|---------|---------------------|
| Core | Company, Branch, User, RolePermission, AuditLog |
| Ventas | Sale, SaleItem, Invoice, Ticket, Quote, RecurringInvoice |
| Compras | PurchaseOrder, Supplier, PaymentOrder |
| Inventario | Product, Warehouse, StockMovement, StockLot |
| Contabilidad | ChartAccount, JournalEntry, JournalEntryLine |
| Tesorería | BankAccount, BankMovement, Check, Receipt |
| CRM | Prospect, PipelineStage, Activity, Seller |
| Integraciones | ApiConfiguration, PaymentTransaction, Subscription |

## Índices clave

- `Company.cuit` — único por tenant fiscal
- `Invoice(companyId, invoiceNumber)` — numeración AFIP
- `RecurringInvoice(companyId, nextEmissionDate, isActive)` — cron de recurrentes
- `User.email` — autenticación global NextAuth
