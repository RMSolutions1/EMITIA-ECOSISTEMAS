'use client';

import { useEffect, useMemo, useState } from 'react';
import { BookMarked } from 'lucide-react';
import { ModuleKpiCard } from '@/components/emitia/module-kpi-card';
import { StatusPill } from '@/components/emitia/status-pill';

export function LibroDiarioClient() {
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [autoOnly, setAutoOnly] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/movements').then((r) => r.json()).catch(() => []),
      fetch('/api/sales?limit=30').then((r) => r.json()).catch(() => []),
      fetch('/api/journal-entries?limit=50').then((r) => r.json()).catch(() => []),
    ]).then(([movs, sales, journal]) => {
      const salesArr = Array.isArray(sales) ? sales : sales.sales || [];
      const journalArr = Array.isArray(journal) ? journal : [];

      const bankEntries = (Array.isArray(movs) ? movs : []).map((m: any) => ({
        id: m.id,
        date: m.date || m.createdAt,
        entryNumber: m.id?.slice(-6)?.toUpperCase(),
        account: '1.1 Caja y Bancos',
        description: m.description || m.concept,
        debit: m.type === 'in' ? m.amount : 0,
        credit: m.type === 'out' ? m.amount : 0,
        source: 'banco',
        status: 'confirmed',
      }));

      const saleEntries = salesArr.map((s: any) => ({
        id: s.id,
        date: s.createdAt,
        entryNumber: s.saleNumber,
        account: '4.1 Ventas',
        description: `Venta ${s.saleNumber}`,
        debit: 0,
        credit: s.total,
        source: 'venta',
        status: 'confirmed',
      }));

      const manualEntries = journalArr.flatMap((entry: any) =>
        (entry.lines || []).map((line: any, idx: number) => ({
          id: `${entry.id}-${idx}`,
          date: entry.date,
          entryNumber: entry.entryNumber,
          account: `${line.accountCode} ${line.accountName}`,
          description: entry.description,
          debit: line.debit,
          credit: line.credit,
          source: 'asiento',
          status: entry.status || 'confirmed',
        })),
      );

      setEntries(
        [...bankEntries, ...saleEntries, ...manualEntries].sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
        ),
      );
      setLoading(false);
    });
  }, []);

  const filtered = useMemo(() => {
    return entries.filter((e) => {
      if (autoOnly && e.source === 'asiento') return false;
      const d = new Date(e.date);
      if (from && d < new Date(from)) return false;
      if (to && d > new Date(to + 'T23:59:59')) return false;
      return true;
    });
  }, [entries, from, to, autoOnly]);

  const totals = useMemo(() => {
    const debe = filtered.reduce((s, e) => s + (e.debit || 0), 0);
    const haber = filtered.reduce((s, e) => s + (e.credit || 0), 0);
    return { count: filtered.length, debe, haber, diff: debe - haber };
  }, [filtered]);

  const fmt = (n: number) =>
    n ? new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(n) : '—';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Libro diario</h1>
        <p className="text-sm text-gray-500 mt-1">Registro cronológico de asientos contables</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end bg-white rounded-xl border border-gray-200 p-4">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Desde</label>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="px-3 py-2 border rounded-lg text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Hasta</label>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="px-3 py-2 border rounded-lg text-sm" />
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-600 pb-2">
          <input type="checkbox" checked={autoOnly} onChange={(e) => setAutoOnly(e.target.checked)} className="rounded border-gray-300" />
          Solo asientos automáticos
        </label>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <ModuleKpiCard label="Total asientos" value={String(totals.count)} icon={BookMarked} accent="blue" />
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs text-gray-500 uppercase tracking-wide">Debe</p>
          <p className="text-xl font-bold text-gray-900 mt-1">{fmt(totals.debe)}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs text-gray-500 uppercase tracking-wide">Haber</p>
          <p className="text-xl font-bold text-gray-900 mt-1">{fmt(totals.haber)}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs text-gray-500 uppercase tracking-wide">Diferencia</p>
          <p className={`text-xl font-bold mt-1 ${totals.diff === 0 ? 'text-emerald-600' : 'text-red-600'}`}>{fmt(totals.diff)}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border overflow-hidden shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Fecha</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Asiento</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Descripción</th>
              <th className="text-right px-4 py-3 font-medium text-gray-600">Debe</th>
              <th className="text-right px-4 py-3 font-medium text-gray-600">Haber</th>
              <th className="text-center px-4 py-3 font-medium text-gray-600">Estado</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="text-center py-12 text-gray-400">Cargando...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-12 text-gray-400">Sin asientos en el período</td></tr>
            ) : (
              filtered.slice(0, 150).map((e) => (
                <tr key={e.id} className="border-b border-gray-100 hover:bg-gray-50/50">
                  <td className="px-4 py-3 whitespace-nowrap">{new Date(e.date).toLocaleDateString('es-AR')}</td>
                  <td className="px-4 py-3 font-mono text-gray-700">{e.entryNumber || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{e.description}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{fmt(e.debit)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{fmt(e.credit)}</td>
                  <td className="px-4 py-3 text-center">
                    <StatusPill variant="confirmed" />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
