'use client';

import { useState } from 'react';
import {
  ClipboardList,
  HandCoins,
  Receipt,
  ShoppingCart,
  Truck,
} from 'lucide-react';
import { ModuleTabs } from '@/components/emitia/module-tabs';
import { VentasPedidosTab } from './ventas-pedidos-tab';
import { VentasDocumentsTab } from './ventas-documents-tab';

const TABS = [
  { id: 'presupuestos', label: 'Presupuestos', icon: ClipboardList },
  { id: 'pedidos', label: 'Pedidos', icon: ShoppingCart },
  { id: 'remitos', label: 'Remitos', icon: Truck },
  { id: 'facturas', label: 'Facturas', icon: Receipt },
  { id: 'cobros', label: 'Cobros', icon: HandCoins },
] as const;

type TabId = (typeof TABS)[number]['id'];

export function VentasClient() {
  const [activeTab, setActiveTab] = useState<TabId>('pedidos');

  return (
    <div className="space-y-6">
      <ModuleTabs tabs={[...TABS]} active={activeTab} onChange={(id) => setActiveTab(id as TabId)} />

      <div className="pt-2">
        {activeTab === 'presupuestos' && <VentasDocumentsTab kind="quotes" />}
        {activeTab === 'pedidos' && <VentasPedidosTab />}
        {activeTab === 'remitos' && <VentasDocumentsTab kind="remitos" />}
        {activeTab === 'facturas' && <VentasDocumentsTab kind="facturas" />}
        {activeTab === 'cobros' && <VentasDocumentsTab kind="cobros" />}
      </div>
    </div>
  );
}
