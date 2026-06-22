'use client';

import { FileText, PenLine, Workflow, FileCheck, Plus, Search } from 'lucide-react';
import { PageHeader } from '@/components/alegra/metric-card';

const TABS = ['Documentos', 'Plantillas', 'Workflows', 'Firmas'] as const;

const SAMPLE_DOCS = [
  { name: 'Contrato de Servicios', type: 'Contrato', customer: 'Cliente Demo', status: 'Firmado', statusTone: 'green' as const },
  { name: 'Orden de Compra OC-001', type: 'Compra', customer: 'Proveedor Demo', status: 'Pendiente', statusTone: 'amber' as const },
  { name: 'Presupuesto P-2026-001', type: 'Ventas', customer: 'Demo EMITIA', status: 'Enviado', statusTone: 'blue' as const },
];

const STATUS_CLASS = {
  green: 'bg-emerald-100 text-emerald-700',
  amber: 'bg-amber-100 text-amber-700',
  blue: 'bg-blue-100 text-blue-700',
};

export function DocumentosClient() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Documentos y workflows"
        description="Gestión documental, plantillas, flujos de aprobación y firmas digitales."
        actions={
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Nuevo documento
          </button>
        }
      />

      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-1">
        {TABS.map((tab, i) => (
          <button
            key={tab}
            type="button"
            className={`rounded-t-lg px-4 py-2 text-sm font-medium transition-colors ${
              i === 0 ? 'border-b-2 border-[#2563EB] text-[#2563EB]' : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            placeholder="Buscar documentos…"
            className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <div className="flex gap-2 text-xs text-gray-500">
          <span className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2">
            <FileText className="h-3.5 w-3.5" /> Documentos
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2">
            <Workflow className="h-3.5 w-3.5" /> Workflows
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2">
            <PenLine className="h-3.5 w-3.5" /> Firmas
          </span>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200/80 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-gray-100 bg-slate-50/80">
            <tr>
              <th className="px-4 py-3 text-left font-medium text-gray-600">Documento</th>
              <th className="px-4 py-3 text-left font-medium text-gray-600">Tipo</th>
              <th className="px-4 py-3 text-left font-medium text-gray-600">Cliente / Proveedor</th>
              <th className="px-4 py-3 text-left font-medium text-gray-600">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {SAMPLE_DOCS.map((doc) => (
              <tr key={doc.name} className="hover:bg-slate-50/50">
                <td className="px-4 py-3 font-medium text-gray-900">
                  <span className="inline-flex items-center gap-2">
                    <FileCheck className="h-4 w-4 text-[#2563EB]" />
                    {doc.name}
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-600">{doc.type}</td>
                <td className="px-4 py-3 text-gray-600">{doc.customer}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_CLASS[doc.statusTone]}`}>
                    {doc.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="border-t border-gray-100 px-4 py-3 text-xs text-gray-400">
          Módulo documental — conectá plantillas y firmas desde Configuración → Integraciones.
        </p>
      </div>
    </div>
  );
}
