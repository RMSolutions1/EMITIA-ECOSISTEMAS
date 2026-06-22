'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { Sparkles, MessageSquare, BarChart3, Bell, X } from 'lucide-react';
import { useState } from 'react';

const QUICK_ACTIONS = [
  { label: 'Asistente inteligente', href: '/contador-ia', icon: MessageSquare },
  { label: 'Reportes automáticos', href: '/reportes', icon: BarChart3 },
  { label: 'Alertas y recomendaciones', href: '/bandeja', icon: Bell },
];

export function AiAssistantWidget() {
  const { data: session } = useSession();
  const [collapsed, setCollapsed] = useState(false);
  const firstName = session?.user?.name?.split(' ')[0] || 'Usuario';

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        className="fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#2563EB] text-white shadow-lg shadow-blue-900/30 transition-transform hover:scale-105"
        aria-label="Abrir asistente IA"
      >
        <Sparkles className="h-6 w-6" />
      </button>
    );
  }

  return (
    <aside className="fixed bottom-6 right-6 z-40 w-[min(100vw-2rem,320px)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10">
      <div className="flex items-start justify-between gap-2 bg-gradient-to-br from-[#2563EB] to-[#1d4ed8] px-4 py-4 text-white">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-100">Inteligencia Artificial</p>
          <p className="mt-1 text-sm font-medium leading-snug">
            Hola {firstName} 👋<br />
            <span className="text-blue-100">¿En qué puedo ayudarte hoy?</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          className="rounded-lg p-1 text-blue-100 hover:bg-white/10 hover:text-white"
          aria-label="Minimizar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <ul className="divide-y divide-slate-100 px-2 py-2">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <li key={action.href}>
              <Link
                href={action.href}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
              >
                <Icon className="h-4 w-4 text-[#2563EB]" />
                {action.label}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="border-t border-slate-100 p-3">
        <Link
          href="/contador-ia"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
        >
          <Sparkles className="h-4 w-4" />
          Preguntar a la IA
        </Link>
      </div>
    </aside>
  );
}
