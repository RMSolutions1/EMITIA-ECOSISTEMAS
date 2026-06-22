'use client';

import { useEffect, useState } from 'react';
import { CreditCard, FileText, Loader2 } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { getErpApiUrl } from '@/lib/api';

interface Invoice {
  id: string;
  invoiceNumber: string;
  status: string;
  total: number;
  createdAt: string;
  customerName: string;
}

export default function FacturasPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${getErpApiUrl()}/api/invoices?portal=customer`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : []))
      .then(setInvoices)
      .catch(() => toast.error('No se pudieron cargar las facturas'))
      .finally(() => setLoading(false));
  }, []);

  const payInvoice = async (invoiceId: string) => {
    setPayingId(invoiceId);
    try {
      const res = await fetch(`${getErpApiUrl()}/api/payments/mercadopago`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceId }),
      });
      if (!res.ok) throw new Error('Error al iniciar pago');
      const data = await res.json();
      if (data.initPoint) window.location.href = data.initPoint;
      else toast.success('Preferencia de pago creada');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error de pago');
    } finally {
      setPayingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div>
      <Toaster />
      <h1 className="text-2xl font-bold mb-6 flex items-center gap-2">
        <FileText className="w-6 h-6" />
        Mis facturas
      </h1>
      {invoices.length === 0 ? (
        <p className="text-gray-500">No hay facturas pendientes.</p>
      ) : (
        <ul className="space-y-3">
          {invoices.map((inv) => (
            <li key={inv.id} className="bg-white border rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-semibold">{inv.invoiceNumber || inv.id}</p>
                <p className="text-sm text-gray-500">
                  {new Date(inv.createdAt).toLocaleDateString('es-AR')} · {inv.status}
                </p>
              </div>
              <p className="text-lg font-bold">${inv.total.toLocaleString('es-AR')}</p>
              {inv.status === 'emitida' && (
                <button
                  type="button"
                  disabled={payingId === inv.id}
                  onClick={() => payInvoice(inv.id)}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
                >
                  {payingId === inv.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CreditCard className="w-4 h-4" />
                  )}
                  Pagar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
