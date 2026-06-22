'use client';

type StatusVariant = 'ok' | 'low' | 'critical' | 'out' | 'pending' | 'sent' | 'partial' | 'received' | 'confirmed';

const styles: Record<StatusVariant, string> = {
  ok: 'bg-emerald-100 text-emerald-700',
  low: 'bg-orange-100 text-orange-700',
  critical: 'bg-red-100 text-red-700',
  out: 'bg-red-900/10 text-red-800',
  pending: 'bg-yellow-100 text-yellow-800',
  sent: 'bg-blue-100 text-blue-700',
  partial: 'bg-orange-100 text-orange-700',
  received: 'bg-emerald-100 text-emerald-700',
  confirmed: 'bg-emerald-100 text-emerald-700',
};

const labels: Record<StatusVariant, string> = {
  ok: 'OK',
  low: 'Bajo',
  critical: 'Crítico',
  out: 'Sin stock',
  pending: 'Pendiente',
  sent: 'Enviada',
  partial: 'Parcial',
  received: 'Recibida',
  confirmed: 'Confirmado',
};

export function StatusPill({ variant, label }: { variant: StatusVariant; label?: string }) {
  return (
    <span className={`inline-flex px-2 py-0.5 text-xs font-semibold rounded-full ${styles[variant]}`}>
      {label || labels[variant]}
    </span>
  );
}

export function getStockStatus(stock: number, minStock: number): StatusVariant {
  if (stock <= 0) return 'out';
  if (stock <= Math.max(1, Math.floor(minStock * 0.3))) return 'critical';
  if (stock <= minStock) return 'low';
  return 'ok';
}
