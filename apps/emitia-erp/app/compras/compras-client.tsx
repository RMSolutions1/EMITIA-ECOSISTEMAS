'use client';

import { useEffect, useState } from 'react';
import {
  CheckCircle,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileText,
  Package,
  Plus,
  Receipt,
  Truck,
  Wallet,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { ModuleTabs } from '@/components/emitia/module-tabs';
import { EmptyModulePanel } from '@/components/emitia/empty-module-panel';
import { ModuleKpiCard } from '@/components/emitia/module-kpi-card';
import { StatusPill } from '@/components/emitia/status-pill';

interface Product {
  id: string;
  name: string;
  sku: string;
  cost: number;
  stock: number;
}

interface Supplier {
  id: string;
  name: string;
}

interface PurchaseOrder {
  id: string;
  orderNumber: string;
  supplier: Supplier;
  subtotal: number;
  tax: number;
  total: number;
  status: string;
  createdAt: string;
  expectedDate?: string;
  items: Array<{
    id: string;
    quantity: number;
    unitCost: number;
    subtotal: number;
    product: Product;
  }>;
}

interface Check {
  id: string;
  type: string;
  checkNumber: string;
  bankName: string;
  amount: number;
  dueDate: string;
  status: string;
  payee?: string | null;
}

const TABS = [
  { id: 'ordenes', label: 'Órdenes', icon: Truck },
  { id: 'presupuestos', label: 'Presupuestos', icon: ClipboardList },
  { id: 'facturas', label: 'Facturas', icon: Receipt },
  { id: 'pagos', label: 'Pagos', icon: Wallet },
  { id: 'gastos', label: 'Gastos', icon: FileText },
];

export function ComprasClient() {
  const [activeTab, setActiveTab] = useState('ordenes');
  const [purchases, setPurchases] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [checks, setChecks] = useState<Check[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedSupplier, setSelectedSupplier] = useState('');
  const [orderItems, setOrderItems] = useState<Array<{ productId: string; quantity: number; unitCost: number }>>([]);
  const [notes, setNotes] = useState('');
  const [expectedDate, setExpectedDate] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [purchasesRes, suppliersRes, productsRes, checksRes] = await Promise.all([
        fetch('/api/purchases'),
        fetch('/api/suppliers'),
        fetch('/api/products'),
        fetch('/api/checks'),
      ]);

      if (purchasesRes.ok) setPurchases(await purchasesRes.json());
      if (suppliersRes.ok) setSuppliers(await suppliersRes.json());
      if (productsRes.ok) setProducts(await productsRes.json());
      if (checksRes.ok) {
        const data = await checksRes.json();
        const list = Array.isArray(data) ? data : data.checks || [];
        setChecks(list.filter((c: Check) => c.type === 'issued'));
      }
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddItem = () => {
    setOrderItems([...orderItems, { productId: '', quantity: 1, unitCost: 0 }]);
  };

  const handleRemoveItem = (index: number) => {
    setOrderItems(orderItems.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: string, value: string | number) => {
    const newItems = [...orderItems];
    if (field === 'productId') {
      const product = products.find((p) => p.id === value);
      newItems[index] = {
        ...newItems[index],
        productId: value as string,
        unitCost: product?.cost || 0,
      };
    } else {
      newItems[index] = { ...newItems[index], [field]: value };
    }
    setOrderItems(newItems);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplier || orderItems.length === 0) {
      toast.error('Seleccioná un proveedor y agregá productos');
      return;
    }

    const validItems = orderItems.filter((item) => item.productId && item.quantity > 0);
    if (validItems.length === 0) {
      toast.error('Agregá al menos un producto válido');
      return;
    }

    try {
      const res = await fetch('/api/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplierId: selectedSupplier,
          items: validItems,
          notes,
          expectedDate: expectedDate || null,
        }),
      });

      if (res.ok) {
        toast.success('Orden de compra creada');
        setShowModal(false);
        resetForm();
        fetchData();
      } else {
        const data = await res.json();
        toast.error(data.error || 'Error al crear orden');
      }
    } catch {
      toast.error('Error al crear orden');
    }
  };

  const handleReceive = async (id: string) => {
    if (!confirm('¿Confirmar recepción de mercadería? Se actualizará el stock.')) return;

    try {
      const res = await fetch(`/api/purchases/${id}/receive`, { method: 'POST' });
      if (res.ok) {
        toast.success('Mercadería recibida - Stock actualizado');
        fetchData();
      } else {
        toast.error('Error al recibir mercadería');
      }
    } catch {
      toast.error('Error al recibir mercadería');
    }
  };

  const resetForm = () => {
    setSelectedSupplier('');
    setOrderItems([]);
    setNotes('');
    setExpectedDate('');
  };

  const orderTotal = orderItems.reduce((sum, item) => sum + item.quantity * item.unitCost, 0);

  const pendingCount = purchases.filter((p) => p.status === 'pending').length;
  const receivedCount = purchases.filter((p) => p.status === 'received').length;
  const issuedCount = purchases.filter((p) => p.status !== 'cancelled').length;
  const partialCount = 0;
  const fmt = (n: number) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(n);

  const getOrderStatus = (status: string): 'pending' | 'sent' | 'partial' | 'received' => {
    if (status === 'received') return 'received';
    if (status === 'cancelled') return 'pending';
    return 'pending';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Compras</h1>
          <p className="text-gray-600 text-sm mt-1">Órdenes, facturas de proveedor y pagos</p>
        </div>
        {activeTab === 'ordenes' && (
          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2.5 rounded-lg hover:bg-blue-700 transition text-sm font-medium"
          >
            <Plus size={18} />
            Nueva Orden
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <ModuleKpiCard label="Órdenes pendientes" value={String(pendingCount)} icon={Truck} accent="amber" />
        <ModuleKpiCard label="Emitidas" value={String(issuedCount)} icon={ClipboardList} accent="blue" />
        <ModuleKpiCard label="Parcialmente recibidas" value={String(partialCount)} icon={Package} accent="orange" />
        <ModuleKpiCard label="Recibidas" value={String(receivedCount)} icon={CheckCircle} accent="green" />
      </div>

      <ModuleTabs
        tabs={TABS.map((t) => ({
          ...t,
          count:
            t.id === 'ordenes'
              ? purchases.length
              : t.id === 'pagos'
                ? checks.length
                : undefined,
        }))}
        active={activeTab}
        onChange={setActiveTab}
      />

      <div className="pt-2">
        {activeTab === 'ordenes' && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            {purchases.length === 0 ? (
              <div className="text-center py-12">
                <Package className="mx-auto text-gray-300" size={48} />
                <p className="mt-4 text-gray-500">No hay órdenes de compra</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Proveedor</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Fecha</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Número</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Estado</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Total</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {purchases.map((order) => (
                      <tr key={order.id} className="hover:bg-gray-50/50">
                        <td className="px-4 py-3 font-medium text-gray-900">{order.supplier.name}</td>
                        <td className="px-4 py-3 text-gray-500">{new Date(order.createdAt).toLocaleDateString('es-AR')}</td>
                        <td className="px-4 py-3 font-mono text-gray-700">{order.orderNumber}</td>
                        <td className="px-4 py-3">
                          <StatusPill variant={getOrderStatus(order.status)} />
                        </td>
                        <td className="px-4 py-3 text-right font-semibold">{fmt(order.total)}</td>
                        <td className="px-4 py-3 text-right">
                          {order.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => handleReceive(order.id)}
                              className="text-xs text-green-600 hover:underline font-medium"
                            >
                              Recibir
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'presupuestos' && (
          <EmptyModulePanel
            icon={ClipboardList}
            title="Presupuestos de compra"
            description="Solicitá cotizaciones a proveedores y compará ofertas antes de generar una orden."
            actionLabel="Gestionar proveedores"
            actionHref="/proveedores"
          />
        )}

        {activeTab === 'facturas' && (
          <EmptyModulePanel
            icon={Receipt}
            title="Facturas de proveedor"
            description="Registrá facturas recibidas de proveedores para controlar cuentas por pagar."
            actionLabel="Ir a contabilidad"
            actionHref="/contabilidad"
          />
        )}

        {activeTab === 'pagos' && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            {checks.length === 0 ? (
              <EmptyModulePanel
                icon={Wallet}
                title="Sin pagos registrados"
                description="Los cheques emitidos y pagos a proveedores aparecerán aquí."
                actionLabel="Ir a tesorería"
                actionHref="/tesoreria"
              />
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Cheque</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Banco</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Beneficiario</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Vencimiento</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Monto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {checks.map((check) => (
                    <tr key={check.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-mono">{check.checkNumber}</td>
                      <td className="px-4 py-3">{check.bankName}</td>
                      <td className="px-4 py-3">{check.payee || '—'}</td>
                      <td className="px-4 py-3 text-gray-500">
                        {new Date(check.dueDate).toLocaleDateString('es-AR')}
                      </td>
                      <td className="px-4 py-3 text-right font-medium">{fmt(check.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === 'gastos' && (
          <EmptyModulePanel
            icon={FileText}
            title="Gastos operativos"
            description="Registrá gastos menores, servicios y consumos para el control de costos."
            actionLabel="Ver reportes"
            actionHref="/reportes"
          />
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <h2 className="text-xl font-bold mb-4">Nueva Orden de Compra</h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Proveedor *</label>
                    <select
                      required
                      value={selectedSupplier}
                      onChange={(e) => setSelectedSupplier(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Seleccionar...</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Fecha esperada</label>
                    <input
                      type="date"
                      value={expectedDate}
                      onChange={(e) => setExpectedDate(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-sm font-medium text-gray-700">Productos</label>
                    <button type="button" onClick={handleAddItem} className="text-blue-600 text-sm hover:underline">
                      + Agregar producto
                    </button>
                  </div>
                  <div className="space-y-2">
                    {orderItems.map((item, index) => (
                      <div key={index} className="flex gap-2 items-center">
                        <select
                          value={item.productId}
                          onChange={(e) => handleItemChange(index, 'productId', e.target.value)}
                          className="flex-1 px-3 py-2 border rounded-lg text-sm"
                        >
                          <option value="">Seleccionar producto...</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.sku})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(index, 'quantity', parseInt(e.target.value) || 1)}
                          className="w-20 px-3 py-2 border rounded-lg text-sm text-center"
                          placeholder="Cant."
                        />
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.unitCost}
                          onChange={(e) => handleItemChange(index, 'unitCost', parseFloat(e.target.value) || 0)}
                          className="w-28 px-3 py-2 border rounded-lg text-sm text-right"
                          placeholder="Costo"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(index)}
                          className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                        >
                          <XCircle size={18} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {orderItems.length > 0 && (
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <div className="flex justify-between text-sm">
                      <span>Subtotal:</span>
                      <span>{fmt(orderTotal)}</span>
                    </div>
                    <div className="flex justify-between text-sm mt-1">
                      <span>IVA (21%):</span>
                      <span>{fmt(orderTotal * 0.21)}</span>
                    </div>
                    <div className="flex justify-between font-semibold mt-2 pt-2 border-t">
                      <span>Total:</span>
                      <span>{fmt(orderTotal * 1.21)}</span>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Notas</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    rows={2}
                  />
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition"
                  >
                    Cancelar
                  </button>
                  <button type="submit" className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition">
                    Crear Orden
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
