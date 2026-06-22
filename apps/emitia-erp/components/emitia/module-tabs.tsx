'use client';

import type { LucideIcon } from 'lucide-react';

export interface ModuleTabItem {
  id: string;
  label: string;
  icon?: LucideIcon;
  count?: number;
}

interface ModuleTabsProps {
  tabs: ModuleTabItem[];
  active: string;
  onChange: (id: string) => void;
  className?: string;
}

export function ModuleTabs({ tabs, active, onChange, className = '' }: ModuleTabsProps) {
  return (
    <div className={`border-b border-gray-200 ${className}`}>
      <nav className="-mb-px flex gap-1 overflow-x-auto scrollbar-hide" aria-label="Tabs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = active === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              className={`flex items-center gap-2 whitespace-nowrap px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                isActive
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {Icon && <Icon className="w-4 h-4 flex-shrink-0" />}
              {tab.label}
              {tab.count != null && tab.count > 0 && (
                <span
                  className={`ml-1 px-1.5 py-0.5 text-xs rounded-full ${
                    isActive ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
