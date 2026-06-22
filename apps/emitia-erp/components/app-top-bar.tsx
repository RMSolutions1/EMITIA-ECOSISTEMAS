'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { signOut } from 'next-auth/react';
import {
  Search,
  ChevronDown,
  LogOut,
  Settings,
  Crown,
  Shield,
  LifeBuoy,
} from 'lucide-react';
import { NotificationBell } from './notification-bell';
import { CommandPalette } from './command-palette';

const ROLE_LABELS: Record<string, string> = {
  superadmin: 'Super Admin',
  company_admin: 'Administrador',
  contador: 'Contador',
  user: 'Usuario',
};

function EmitiaBrandBadge() {
  return (
    <div
      className="hidden sm:flex items-center gap-2 rounded-lg border border-blue-100/80 bg-gradient-to-r from-slate-50 via-blue-50/80 to-indigo-50/60 px-2.5 py-1.5 shadow-sm"
      aria-label="Emitia ERP"
    >
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#2563EB] shadow-sm shadow-blue-600/20">
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-white" fill="none" aria-hidden>
          <path d="M8 12h8M12 8v8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      </span>
      <span className="text-xs font-semibold tracking-tight text-slate-800 whitespace-nowrap">
        Emitia ERP
      </span>
    </div>
  );
}

export function AppTopBar() {
  const { data: session } = useSession();
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const user = session?.user as
    | { name?: string | null; email?: string | null; role?: string; companyName?: string; companyPlan?: string }
    | undefined;
  const companyName = user?.companyName;
  const role = user?.role || 'user';

  const roleLabel = ROLE_LABELS[role] || 'Usuario';
  const initial = user?.name?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || 'U';

  const avatarColor =
    role === 'superadmin' ? 'bg-violet-600' :
    role === 'company_admin' ? 'bg-blue-600' :
    role === 'contador' ? 'bg-teal-600' : 'bg-slate-600';

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setShowCommandPalette(true);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-[52px] shrink-0 items-center gap-3 border-b border-gray-200/80 bg-white/95 px-4 pl-14 shadow-[0_1px_2px_rgba(15,23,42,0.04)] backdrop-blur-md lg:pl-6">
      {/* Buscador premium: solo lupa + placeholder */}
      <button
        type="button"
        onClick={() => setShowCommandPalette(true)}
        className="group flex h-10 flex-1 max-w-xl items-center gap-2.5 rounded-xl border border-gray-200/90 bg-[#F8FAFC] px-3.5 text-left transition-all hover:border-gray-300 hover:bg-white hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        aria-label="Buscar en Emitia ERP"
      >
        <Search className="h-[18px] w-[18px] shrink-0 text-gray-400 transition-colors group-hover:text-gray-500" />
        <span className="flex-1 truncate text-sm text-gray-400 select-none">Buscar...</span>
      </button>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {companyName && (
          <span
            className="hidden xl:block max-w-[120px] truncate text-[11px] font-medium text-gray-400 pr-1"
            title={companyName}
          >
            {companyName}
          </span>
        )}

        <EmitiaBrandBadge />

        <Link
          href="/guias"
          className="hidden md:flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-50 hover:text-gray-600"
          title="Ayuda"
        >
          <LifeBuoy className="h-[18px] w-[18px]" />
        </Link>

        <NotificationBell />

        <div className="relative ml-0.5" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex items-center gap-2 rounded-xl py-1 pl-1 pr-2 transition-colors hover:bg-gray-50"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold text-white ring-2 ring-white shadow-sm ${avatarColor}`}>
              {initial}
            </span>
            <span className="hidden min-w-0 text-left lg:block">
              <span className="block max-w-[100px] truncate text-sm font-medium leading-tight text-gray-900">
                {user?.name || 'Usuario'}
              </span>
              <span className="block text-[10px] leading-tight text-gray-400">{roleLabel}</span>
            </span>
            <ChevronDown className={`hidden lg:block h-4 w-4 text-gray-400 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-2 w-64 overflow-hidden rounded-xl border border-gray-200/90 bg-white shadow-xl shadow-slate-200/50">
              <div className="border-b border-gray-100 bg-gradient-to-b from-gray-50/90 to-white px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className={`flex h-10 w-10 items-center justify-center rounded-full text-base font-semibold text-white ${avatarColor}`}>
                    {initial}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-900">{user?.name || 'Usuario'}</p>
                    <p className="truncate text-xs text-gray-500">{user?.email}</p>
                  </div>
                </div>
                {role === 'superadmin' ? (
                  <div className="mt-2 flex items-center gap-1.5 rounded-md bg-violet-50 px-2 py-1 text-xs font-medium text-violet-700">
                    <Crown className="h-3.5 w-3.5" /> Super Administrador
                  </div>
                ) : companyName ? (
                  <div className="mt-2 truncate rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700">
                    {companyName}
                  </div>
                ) : null}
              </div>

              <div className="py-1">
                {role === 'superadmin' && (
                  <Link
                    href="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 transition-colors hover:bg-gray-50"
                  >
                    <Shield className="h-4 w-4 text-gray-400" /> Panel de plataforma
                  </Link>
                )}
                {(role === 'company_admin' || role === 'superadmin') && (
                  <Link
                    href="/configuracion"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 transition-colors hover:bg-gray-50"
                  >
                    <Settings className="h-4 w-4 text-gray-400" /> Configuración
                  </Link>
                )}
                <Link
                  href="/guias"
                  onClick={() => setMenuOpen(false)}
                  className="flex md:hidden items-center gap-3 px-4 py-2.5 text-sm text-gray-700 transition-colors hover:bg-gray-50"
                >
                  <LifeBuoy className="h-4 w-4 text-gray-400" /> Ayuda
                </Link>
              </div>

              <div className="border-t border-gray-100 py-1">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    signOut({ callbackUrl: '/login' });
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" /> Cerrar sesión
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <CommandPalette externalOpen={showCommandPalette} onClose={() => setShowCommandPalette(false)} />
    </header>
  );
}
