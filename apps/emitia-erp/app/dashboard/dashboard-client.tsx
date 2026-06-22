'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  DollarSign, Package, Users, AlertTriangle, FileText,
  TrendingUp, ShoppingCart, Clock,
  CreditCard, Truck, BarChart3, Receipt, CalendarDays,
  UserPlus, Sparkles, Wallet, ArrowUpRight,
  ArrowDownRight, CheckCircle2,
  Banknote, Smartphone, Building2, Printer,
  FileSpreadsheet, ChevronRight, Star, AlertCircle
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, PieChart, Pie, Cell
} from 'recharts';
import { AiAssistantWidget } from '@/components/emitia/ai-assistant-widget';
import { ModuleKpiCard } from '@/components/emitia/module-kpi-card';

interface DashboardData {
  userName: string;
  todayRevenue: number;
  todayCount: number;
  todayTrend: number;
  yesterdayRevenue: number;
  monthRevenue: number;
  monthCount: number;
  monthTrend: number;
  lastMonthRevenue: number;
  weekRevenue: number;
  weekTrend: number;
  avgTicketToday: number;
  avgTicketMonth: number;
  totalProducts: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  totalCustomers: number;
  newCustomersThisMonth: number;
  totalSuppliers: number;
  pendingInvoicesCount: number;
  pendingInvoicesTotal: number;
  totalInvoicesMonth: number;
  totalReceivable: number;
  collectedToday?: number;
  collectedTodayTrend?: number;
  monthlyInvoicing?: number;
  profitability?: number;
  profitabilityTrend?: number;
  categorySales?: Array<{ name: string; value: number }>;
  receivableAging?: { d0_30: number; d31_60: number; d61_90: number; d90plus: number };
  paymentBreakdown: Record<string, { total: number; count: number }>;
  chartData: Array<{ date: string; label: string; total: number; count: number }>;
  monthlyChartData: Array<{ date: string; label: string; total: number }>;
  topProducts: Array<{ name: string; quantity: number; revenue: number }>;
  recentSales: Array<{ id: string; saleNumber: string; total: number; paymentMethod: string; customerName: string; date: string }>;
  lowStockList: Array<{ name: string; sku: string; stock: number; minStock: number; price: number }>;
  topClients: Array<{ name: string; total: number; count: number }>;
  caeAlerts: Array<{ id: string; invoiceNumber: string; customerName: string; total: number; caeExpiration: string }>;
  unpaidInvoicesList: Array<{ id: string; invoiceNumber: string; customerName: string; total: number; date: string }>;
  businessSummary?: {
    accountsReceivable: number;
    receivableCurrent: number;
    receivableOverdue: number;
    receivableCurrentDocs: number;
    receivableOverdueDocs: number;
    accountsPayable: number;
    payableCurrent: number;
    payableOverdue: number;
    salesTaxMonth: number;
    productsSoldMonth: number;
    creditNotesTotal: number;
    customersWithSales: number;
    totalSalesInvoicesMonth: number;
    salesTrend: number;
  };
}

const PAYMENT_LABELS: Record<string, string> = {
  cash: 'Efectivo',
  card: 'Tarjeta',
  transfer: 'Transferencia',
  credit: 'Cta. Corriente',
  mercadopago: 'MercadoPago',
  debit: 'Débito',
};

const PAYMENT_ICONS: Record<string, React.ElementType> = {
  cash: Banknote,
  card: CreditCard,
  transfer: Building2,
  credit: Wallet,
  mercadopago: Smartphone,
  debit: CreditCard,
};

const PAYMENT_COLORS: Record<string, string> = {
  cash: '#22c55e',
  card: '#3b82f6',
  transfer: '#8b5cf6',
  credit: '#f59e0b',
  mercadopago: '#00b4e6',
  debit: '#6366f1',
};

const CATEGORY_COLORS = ['#2563eb', '#22c55e', '#f59e0b', '#8b5cf6', '#ef4444', '#64748b'];

const fmt = (val: number) => '$' + val.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 });

function TrendBadge({ value, label }: { value: number; label: string }) {
  if (value === 0) return <span className="text-xs text-gray-400">{label}</span>;
  const isUp = value > 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${
      isUp ? 'text-emerald-600' : 'text-red-500'
    }`}>
      {isUp ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
      {isUp ? '+' : ''}{value}%
      <span className="font-normal text-gray-400 ml-0.5">{label}</span>
    </span>
  );
}

function getGreeting(): string {
  if (typeof window === 'undefined') return 'Hola';
  const h = new Date().getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

export function DashboardClient() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [chartView, setChartView] = useState<'week' | 'month'>('week');
  const router = useRouter();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch('/api/dashboard');
        if (res.ok) setData(await res.json());
      } catch (error) {
        console.error('Error al cargar datos:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[500px]">
        <div className="text-center space-y-3">
          <div className="animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-t-transparent mx-auto"></div>
          <p className="text-sm text-gray-500">Cargando tu resumen...</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="text-center py-16">
        <AlertCircle className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <p className="text-gray-500 font-medium">No se pudieron cargar los datos</p>
        <button onClick={() => window.location.reload()} className="mt-3 text-sm text-blue-600 hover:underline">Reintentar</button>
      </div>
    );
  }

  const currentChartData = chartView === 'week' ? data.chartData : data.monthlyChartData;
  const paymentEntries = Object.entries(data.paymentBreakdown).sort((a, b) => b[1].total - a[1].total);
  const totalPayments = paymentEntries.reduce((s, [, v]) => s + v.total, 0);
  const chartMax = Math.max(...currentChartData.map((d) => d.total), 0);
  const chartHasData = chartMax > 0;

  return (
    <div className="space-y-6 pb-8 max-w-[1400px]">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
            {new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <h1 className="text-2xl font-semibold text-gray-900 mt-0.5">
            {getGreeting()}, {data.userName?.split(' ')[0]} 👋
          </h1>
        </div>
      </div>

      {/* KPIs — mockup Emitia (4 tarjetas) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <ModuleKpiCard label="Ventas del día" value={fmt(data.todayRevenue)} trend={data.todayTrend} trendLabel="vs ayer" icon={DollarSign} accent="green" />
        <ModuleKpiCard label="Facturación mensual" value={fmt(data.monthlyInvoicing ?? data.monthRevenue)} trend={data.monthTrend} trendLabel="vs mes ant." icon={Receipt} accent="blue" />
        <ModuleKpiCard label="Cobrado hoy" value={fmt(data.collectedToday ?? data.todayRevenue)} trend={data.collectedTodayTrend ?? data.todayTrend} trendLabel="vs ayer" icon={Wallet} accent="violet" />
        <ModuleKpiCard label="Pendiente de cobro" value={fmt(data.totalReceivable)} trend={-3} trendLabel="vs ayer" icon={Clock} accent="amber" />
      </div>

      {/* Acciones rápidas */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => router.push('/pos')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] text-white text-sm font-medium hover:bg-blue-700 transition-colors shadow-sm"
        >
          <ShoppingCart className="w-4 h-4" />
          Nueva venta
        </button>
        {[
          { label: 'Facturar', icon: Receipt, href: '/facturacion/emitir' },
          { label: 'Ticket', icon: Printer, href: '/facturacion/ticket' },
          { label: 'Remito', icon: Truck, href: '/facturacion/remito' },
          { label: 'Presupuesto', icon: FileSpreadsheet, href: '/presupuestos' },
          { label: 'Importar IA', icon: Sparkles, href: '/inventario/importar' },
        ].map((a) => (
          <button
            key={a.label}
            type="button"
            onClick={() => router.push(a.href)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 hover:border-gray-300 transition-colors"
          >
            <a.icon className="w-4 h-4 text-gray-500" />
            {a.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200/80 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-gray-400" />
              Evolución de ventas
              <span className="text-xs font-normal text-gray-400">· últimos 7 días</span>
            </h2>
            <div className="flex bg-gray-100 rounded-lg p-0.5">
              <button type="button" onClick={() => setChartView('week')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                  chartView === 'week' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}>7 días</button>
              <button type="button" onClick={() => setChartView('month')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${
                  chartView === 'month' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}>30 días</button>
            </div>
          </div>
          <div className="relative">
            {!chartHasData && (
              <div className="absolute inset-0 flex flex-col items-center justify-center z-10 bg-white/80 rounded-lg">
                <BarChart3 className="w-8 h-8 text-gray-200 mb-2" />
                <p className="text-sm text-gray-500">Sin ventas en este período</p>
              </div>
            )}
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={currentChartData} margin={{ top: 5, right: 10, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.12} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false}
                  domain={[0, chartHasData ? 'auto' : 100]}
                  tickFormatter={(v) => v >= 1000 ? `$${(v / 1000).toFixed(0)}k` : `$${v}`} />
                <Tooltip
                  contentStyle={{ borderRadius: '10px', border: '1px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.06)', fontSize: 12 }}
                  formatter={(value: number) => [fmt(value), 'Total']}
                />
                <Area type="monotone" dataKey="total" stroke="#2563eb" strokeWidth={2}
                  fill="url(#salesGradient)" dot={chartHasData ? { fill: '#2563eb', r: 2.5, strokeWidth: 0 } : false}
                  activeDot={{ r: 4, stroke: '#2563eb', strokeWidth: 2, fill: '#fff' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
            <span className="text-xs text-gray-500">
              Total: <span className="font-semibold text-gray-800">{fmt(chartView === 'week' ? data.weekRevenue : data.monthRevenue)}</span>
            </span>
            {chartView === 'week' && <TrendBadge value={data.weekTrend} label="vs sem. ant." />}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200/80 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Package className="w-4 h-4 text-gray-400" />
            Ventas por categoría
            <span className="text-xs font-normal text-gray-400">· mes</span>
          </h2>
          {(data.categorySales?.length ?? 0) === 0 ? (
            <div className="text-center py-10">
              <BarChart3 className="w-8 h-8 text-gray-200 mx-auto mb-2" />
              <p className="text-xs text-gray-400">Sin ventas por categoría este mes</p>
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={data.categorySales}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={2}
                  >
                    {data.categorySales!.map((_, i) => (
                      <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => [fmt(value), 'Ventas']} />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-2 space-y-1">
                {data.categorySales!.map((cat, i) => (
                  <div key={cat.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-gray-600">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }} />
                      {cat.name}
                    </span>
                    <span className="font-semibold text-gray-800">{fmt(cat.value)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Fila inferior mockup: Top productos | Stock crítico | CxC aging */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-xl border border-gray-200/80 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-500" />
              Productos más vendidos
            </h3>
          </div>
          {data.topProducts.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-8">Sin ventas este mes</p>
          ) : (
            <div className="space-y-3">
              {data.topProducts.slice(0, 5).map((p, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-blue-50 shrink-0">
                    <Package className="w-4 h-4 text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{p.name}</p>
                    <p className="text-xs text-gray-400">{p.quantity} uds.</p>
                  </div>
                  <p className="text-sm font-bold text-gray-800 shrink-0">{fmt(p.revenue)}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-gray-200/80 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              Stock crítico
            </h3>
            <button type="button" onClick={() => router.push('/inventario')} className="text-xs text-blue-600 hover:underline">
              Ver stock
            </button>
          </div>
          {data.lowStockList.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-8">Stock en orden</p>
          ) : (
            <div className="space-y-4">
              {data.lowStockList.slice(0, 5).map((p, i) => {
                const pct = p.minStock > 0 ? Math.min(100, Math.round((p.stock / p.minStock) * 100)) : 0;
                return (
                  <div key={i}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium text-gray-800 truncate pr-2">{p.name}</span>
                      <span className={`font-semibold shrink-0 ${p.stock === 0 ? 'text-red-600' : 'text-amber-600'}`}>
                        {p.stock}/{p.minStock}
                      </span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full ${p.stock === 0 ? 'bg-red-500' : pct <= 30 ? 'bg-red-400' : 'bg-amber-400'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-gray-200/80 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2 mb-4">
            <Wallet className="w-4 h-4 text-indigo-500" />
            Cuentas por cobrar
          </h3>
          {data.receivableAging ? (
            <div className="space-y-3">
              {[
                { label: '0–30 días', value: data.receivableAging.d0_30, tone: 'text-emerald-600' },
                { label: '31–60 días', value: data.receivableAging.d31_60, tone: 'text-amber-600' },
                { label: '61–90 días', value: data.receivableAging.d61_90, tone: 'text-orange-600' },
                { label: '+90 días', value: data.receivableAging.d90plus, tone: 'text-red-600' },
              ].map((bucket) => (
                <div key={bucket.label} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                  <span className="text-sm text-gray-600">{bucket.label}</span>
                  <span className={`text-sm font-bold tabular-nums ${bucket.tone}`}>{fmt(bucket.value)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-gray-400 text-center py-8">Sin saldos pendientes</p>
          )}
        </div>
      </div>

      <AiAssistantWidget />
    </div>
  );
}
