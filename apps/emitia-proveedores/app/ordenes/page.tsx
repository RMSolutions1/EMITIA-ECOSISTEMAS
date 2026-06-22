'use client';

import { useEffect, useState } from 'react';
import { ClipboardList, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { getErpApiUrl } from '@/lib/api';

interface PurchaseOrder {
  id: string;
  orderNumber: string;
  status: string;
  total: number;
  createdAt: string;
}

export default function OrdenesPage() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${getErpApiUrl()}/api/purchase-orders?portal=supplier`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : []))
      .then(setOrders)
      .catch(() => toast.error('No se pudieron cargar las órdenes'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="w-8 h-8 animate-spin text-violet-600" />
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6 flex items-center gap-2">
        <ClipboardList className="w-6 h-6" />
        Órdenes de compra
      </h1>
      {orders.length === 0 ? (
        <p className="text-gray-500">No hay órdenes asignadas.</p>
      ) : (
        <ul className="space-y-3">
          {orders.map((o) => (
            <li key={o.id} className="bg-white border rounded-xl p-4 flex justify-between items-center">
              <div>
                <p className="font-semibold">{o.orderNumber || o.id}</p>
                <p className="text-sm text-gray-500">
                  {new Date(o.createdAt).toLocaleDateString('es-AR')} · {o.status}
                </p>
              </div>
              <p className="font-bold">${o.total.toLocaleString('es-AR')}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
