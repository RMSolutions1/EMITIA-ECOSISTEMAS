'use client';

import type { LucideIcon } from 'lucide-react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';

interface ModuleKpiCardProps {
  label: string;
  value: string;
  icon: LucideIcon;
  trend?: number;
  trendLabel?: string;
  accent?: 'blue' | 'green' | 'red' | 'orange' | 'violet' | 'amber' | 'slate';
}

const accentMap = {
  blue: { border: 'border-l-blue-500', icon: 'bg-blue-50 text-blue-600' },
  green: { border: 'border-l-emerald-500', icon: 'bg-emerald-50 text-emerald-600' },
  red: { border: 'border-l-red-500', icon: 'bg-red-50 text-red-600' },
  orange: { border: 'border-l-orange-500', icon: 'bg-orange-50 text-orange-600' },
  violet: { border: 'border-l-violet-500', icon: 'bg-violet-50 text-violet-600' },
  amber: { border: 'border-l-amber-500', icon: 'bg-amber-50 text-amber-600' },
  slate: { border: 'border-l-slate-500', icon: 'bg-slate-50 text-slate-600' },
};

export function ModuleKpiCard({
  label,
  value,
  icon: Icon,
  trend,
  trendLabel,
  accent = 'blue',
}: ModuleKpiCardProps) {
  const colors = accentMap[accent];
  return (
    <div className={`bg-white rounded-xl border border-gray-200/80 p-5 shadow-sm border-l-4 ${colors.border}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</p>
          <p className="text-2xl font-semibold text-gray-900 tabular-nums">{value}</p>
          {trend !== undefined && trendLabel && (
            <p className={`inline-flex items-center gap-0.5 text-xs font-semibold ${trend >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
              {trend >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
              {trend >= 0 ? '+' : ''}{trend}% <span className="font-normal text-gray-400">{trendLabel}</span>
            </p>
          )}
        </div>
        <div className={`p-2.5 rounded-lg shrink-0 ${colors.icon}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}
