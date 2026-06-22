'use client';

import { useEffect, useState } from 'react';
import { FileUp, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { getErpApiUrl } from '@/lib/api';

interface SupplierInvoice {
  id: string;
  invoiceNumber: string;
  status: string;
  total: number;
  dueDate?: string;
}

export default function FacturasProveedorPage() {
  const [invoices, setInvoices] = useState<SupplierInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    fetch(`${getErpApiUrl()}/api/supplier-invoices?portal=supplier`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : []))
      .then(setInvoices)
      .catch(() => toast.error('No se pudieron cargar las facturas'))
      .finally(() => setLoading(false));
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch(`${getErpApiUrl()}/api/supplier-invoices/upload`, {
        method: 'POST',
        credentials: 'include',
        body: form,
      });
      if (!res.ok) throw new Error('Error al subir factura');
      toast.success('Factura enviada');
      const updated = await fetch(`${getErpApiUrl()}/api/supplier-invoices?portal=supplier`, {
        credentials: 'include',
      }).then((r) => (r.ok ? r.json() : []));
      setInvoices(updated);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error de carga');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="w-8 h-8 animate-spin text-violet-600" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold">Mis facturas</h1>
        <label className="inline-flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg text-sm font-medium cursor-pointer hover:bg-violet-700">
          {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileUp className="w-4 h-4" />}
          Subir factura
          <input type="file" accept=".pdf,.xml" className="hidden" onChange={handleUpload} disabled={uploading} />
        </label>
      </div>
      {invoices.length === 0 ? (
        <p className="text-gray-500">No hay facturas registradas.</p>
      ) : (
        <ul className="space-y-3">
          {invoices.map((inv) => (
            <li key={inv.id} className="bg-white border rounded-xl p-4 flex justify-between items-center">
              <div>
                <p className="font-semibold">{inv.invoiceNumber}</p>
                <p className="text-sm text-gray-500">{inv.status}</p>
              </div>
              <p className="font-bold">${inv.total.toLocaleString('es-AR')}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
