'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, Minus, Plus, Search, ShoppingCart, Trash2 } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { getErpApiUrl } from '@/lib/api';

interface Product {
  id: string;
  name: string;
  sku: string;
  price: number;
  stock: number;
}

interface CartItem extends Product {
  quantity: number;
}

export default function PosClient() {
  const api = getErpApiUrl();
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);

  const searchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${api}/api/products?search=${encodeURIComponent(query)}`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Error al buscar productos');
      setProducts(await res.json());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error de conexión con emitia-erp');
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [api, query]);

  useEffect(() => {
    const t = setTimeout(() => {
      if (query.length >= 2) searchProducts();
    }, 300);
    return () => clearTimeout(t);
  }, [query, searchProducts]);

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.id === product.id ? { ...i, quantity: Math.min(i.quantity + 1, product.stock) } : i,
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const updateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.id === id ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0),
    );
  };

  const total = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);

  const checkout = async () => {
    if (cart.length === 0) return;
    setCheckingOut(true);
    try {
      const res = await fetch(`${api}/api/sales`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart.map((i) => ({
            productId: i.id,
            quantity: i.quantity,
            unitPrice: i.price,
          })),
          paymentMethod: 'cash',
        }),
      });
      if (!res.ok) throw new Error('No se pudo registrar la venta');
      toast.success('Venta registrada');
      setCart([]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error al cobrar');
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 gap-0">
      <Toaster position="top-center" />
      <section className="p-4 border-r border-slate-700">
        <div className="flex items-center gap-2 mb-4">
          <Search className="w-5 h-5 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar producto..."
            className="flex-1 bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-2 max-h-[calc(100vh-8rem)] overflow-y-auto">
            {products.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => addToCart(p)}
                className="text-left p-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600"
              >
                <p className="font-medium truncate">{p.name}</p>
                <p className="text-xs text-slate-400">{p.sku}</p>
                <p className="text-emerald-400 font-bold mt-1">${p.price.toLocaleString('es-AR')}</p>
              </button>
            ))}
          </div>
        )}
      </section>
      <section className="p-4 flex flex-col">
        <div className="flex items-center gap-2 mb-4">
          <ShoppingCart className="w-5 h-5" />
          <h2 className="font-semibold">Carrito</h2>
        </div>
        <div className="flex-1 space-y-2 overflow-y-auto">
          {cart.map((item) => (
            <div key={item.id} className="flex items-center gap-2 bg-slate-800 rounded-lg p-3">
              <div className="flex-1 min-w-0">
                <p className="truncate text-sm font-medium">{item.name}</p>
                <p className="text-xs text-slate-400">${item.price.toLocaleString('es-AR')}</p>
              </div>
              <button type="button" onClick={() => updateQty(item.id, -1)} className="p-1">
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-6 text-center">{item.quantity}</span>
              <button type="button" onClick={() => updateQty(item.id, 1)} className="p-1">
                <Plus className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => updateQty(item.id, -item.quantity)} className="p-1 text-red-400">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
        <div className="mt-4 pt-4 border-t border-slate-700">
          <p className="text-2xl font-bold mb-4">${total.toLocaleString('es-AR')}</p>
          <button
            type="button"
            disabled={cart.length === 0 || checkingOut}
            onClick={checkout}
            className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 font-semibold"
          >
            {checkingOut ? 'Procesando...' : 'Cobrar'}
          </button>
          <p className="text-xs text-slate-500 mt-2 text-center">API: {api}</p>
        </div>
      </section>
    </div>
  );
}
