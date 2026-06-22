'use client';

import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';

interface EmptyModulePanelProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
}

export function EmptyModulePanel({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionHref,
}: EmptyModulePanelProps) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 py-16 px-6 text-center">
      <Icon className="w-14 h-14 text-gray-300 mx-auto mb-4" />
      <h3 className="text-lg font-semibold text-gray-900 mb-1">{title}</h3>
      <p className="text-sm text-gray-500 max-w-md mx-auto mb-6">{description}</p>
      {actionLabel && actionHref && (
        <Link
          href={actionHref}
          className="inline-flex items-center px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
