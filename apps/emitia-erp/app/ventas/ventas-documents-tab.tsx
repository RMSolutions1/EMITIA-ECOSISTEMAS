'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { ExternalLink, FileText, Loader2, Search } from 'lucide-react';

type DocKind = 'quotes' | 'remitos' | 'facturas' | 'cobros';

interface VentasDocumentsTabProps {
  kind: DocKind;
}

interface DocRow {
  id: string;
  number: string;
  customer: string;
  date: string;
  total: number;
  status: string;
  statusLabel: string;
  statusClass: string;
  href?: string;
}

const quoteStatus: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Pendiente', cls: 'bg-yellow-100 text-yellow-700' },
  approved: { label: 'Aprobado', cls: 'bg-green-100 text-green-700' },
  rejected: { label: 'Rechazado', cls: 'bg-red-100 text-red-700' },
  converted: { label: 'Convertido', cls: 'bg-blue-100 text-blue-700' },
  expired: { label: 'Vencido', cls: 'bg-gray-100 text-gray-600' },
};

const invoiceStatus: Record<string, { label: string; cls: string }> = {
  pendiente: { label: 'Pendiente', cls: 'bg-yellow-100 text-yellow-700' },
  emitida: { label: 'Emitida', cls: 'bg-green-100 text-green-700' },
  anulada: { label: 'Anulada', cls: 'bg-red-100 text-red-700' },
  rechazada: { label: 'Rechazada', cls: 'bg-red-100 text-red-700' },
};

const config: Record<
  DocKind,
  { endpoint: string; emptyTitle: string; emptyDesc: string; createHref: string; createLabel: string }
> = {
  quotes: {
    endpoint: '/api/quotes',
    emptyTitle: 'Sin presupuestos',
    emptyDesc: 'Creá presupuestos para tus clientes desde el módulo de facturación.',
    createHref: '/facturacion/presupuesto',
    createLabel: 'Nuevo presupuesto',
  },
  remitos: {
    endpoint: '/api/remitos',
    emptyTitle: 'Sin remitos',
    emptyDesc: 'Los remitos de entrega aparecerán aquí.',
    createHref: '/facturacion/remito',
    createLabel: 'Nuevo remito',
  },
  facturas: {
    endpoint: '/api/invoices',
    emptyTitle: 'Sin facturas',
    emptyDesc: 'Las facturas electrónicas emitidas se listan aquí.',
    createHref: '/facturacion',
    createLabel: 'Ir a facturación',
  },
  cobros: {
    endpoint: '/api/receipts',
    emptyTitle: 'Sin cobros registrados',
    emptyDesc: 'Los recibos de cobro a clientes aparecerán aquí.',
    createHref: '/cuentas-corrientes',
    createLabel: 'Nueva cobranza',
  },
};

function mapRows(kind: DocKind, data: unknown): DocRow[] {
  if (kind === 'quotes') {
    const payload = data as { quotes?: Array<Record<string, unknown>> };
    const list = payload.quotes ?? (Array.isArray(data) ? data : []);
    return list.map((q) => {
      const st = quoteStatus[String(q.status)] || quoteStatus.pending;
      return {
        id: String(q.id),
        number: String(q.quoteNumber),
        customer: String(q.customerName),
        date: String(q.createdAt),
        total: Number(q.total) || 0,
        status: String(q.status),
        statusLabel: st.label,
        statusClass: st.cls,
      };
    });
  }

  if (kind === 'cobros') {
    const list = Array.isArray(data) ? data : [];
    return list.map((r: Record<string, unknown>) => ({
      id: String(r.id),
      number: String(r.receiptNumber),
      customer: String(r.customerName),
      date: String(r.date),
      total: Number(r.totalAmount) || 0,
      status: String(r.status || 'registered'),
      statusLabel: 'Registrado',
      statusClass: 'bg-green-100 text-green-700',
    }));
  }

  const list = Array.isArray(data) ? data : [];
  return list
    .filter((inv: Record<string, unknown>) => {
      if (kind === 'remitos') return inv.documentType === 'remito';
      return inv.documentType !== 'remito';
    })
    .map((inv: Record<string, unknown>) => {
      const st = invoiceStatus[String(inv.status)] || invoiceStatus.pendiente;
      return {
        id: String(inv.id),
        number: String(inv.invoiceNumber),
        customer: String(inv.customerName),
        date: String(inv.createdAt),
        total: Number(inv.total) || 0,
        status: String(inv.status),
        statusLabel: st.label,
        statusClass: st.cls,
        href: kind === 'facturas' ? `/facturacion/${inv.id}` : undefined,
      };
    });
}

export function VentasDocumentsTab({ kind }: VentasDocumentsTabProps) {
  const [rows, setRows] = useState<DocRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const cfg = config[kind];

  const fetchDocs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(cfg.endpoint);
      if (res.ok) {
        const data = await res.json();
        setRows(mapRows(kind, data));
      }
    } catch {
      console.error('Error al cargar documentos');
    } finally {
      setLoading(false);
    }
  }, [cfg.endpoint, kind]);

  useEffect(() => {
    fetchDocs();
  }, [fetchDocs]);

  const filtered = rows.filter(
    (r) =>
      r.number.toLowerCase().includes(search.toLowerCase()) ||
      r.customer.toLowerCase().includes(search.toLowerCase()),
  );

  const totalAmount = filtered.reduce((s, r) => s + r.total, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="relative flex-1 max-w-md w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Buscar por número o cliente..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <Link
          href={cfg.createHref}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 whitespace-nowrap"
        >
          <ExternalLink className="w-4 h-4" />
          {cfg.createLabel}
        </Link>
      </div>

      {filtered.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <p className="text-xs text-gray-500">Documentos</p>
            <p className="text-2xl font-bold text-gray-900">{filtered.length}</p>
          </div>
          {kind !== 'remitos' && (
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <p className="text-xs text-gray-500">Total</p>
              <p className="text-2xl font-bold text-blue-600">
                ${totalAmount.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
              </p>
            </div>
          )}
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 px-4">
            <FileText className="w-14 h-14 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">{cfg.emptyTitle}</p>
            <p className="text-gray-400 text-sm mt-1 mb-4">{cfg.emptyDesc}</p>
            <Link href={cfg.createHref} className="text-blue-600 text-sm font-medium hover:underline">
              {cfg.createLabel}
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Número</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Cliente</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Fecha</th>
                  {kind !== 'remitos' && (
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Importe</th>
                  )}
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-gray-50/50">
                    <td className="px-4 py-3 font-mono font-medium text-gray-900">
                      {row.href ? (
                        <Link href={row.href} className="text-blue-600 hover:underline">
                          {row.number}
                        </Link>
                      ) : (
                        row.number
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{row.customer}</td>
                    <td className="px-4 py-3 text-gray-500">
                      {format(new Date(row.date), 'dd/MM/yyyy', { locale: es })}
                    </td>
                    {kind !== 'remitos' && (
                      <td className="px-4 py-3 text-right font-medium text-gray-900">
                        ${row.total.toLocaleString('es-AR', { minimumFractionDigits: 2 })}
                      </td>
                    )}
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${row.statusClass}`}>
                        {row.statusLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
