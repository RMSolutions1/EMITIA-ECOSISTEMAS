'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { 
  LayoutDashboard, 
  ShoppingCart, 
  Package, 
  Users, 
  FileText,
  Menu,
  X,
  Building2,
  Truck,
  BarChart3,
  CreditCard,
  Settings,
  Receipt,
  Wallet,
  FileCheck,
  Tags,
  UserCheck,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Landmark,
  Printer,
  FileSpreadsheet,
  Link2,
  Shield,
  Database,
  Plug,
  ChevronLeft,
  Crown,
  UserCog,
  Sparkles,
  BookOpen,
  Repeat,
  Inbox,
  HandCoins,
  CircleDollarSign,
  FileMinus,
  Contact,
  Warehouse,
  SlidersHorizontal,
  Layers,
  Scale,
  BookMarked,
  PenLine,
  ListTodo,
  ArrowDownCircle,
  ArrowUpCircle,
  ExternalLink,
} from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import { BrandLogo } from './brand-logo';

interface NavItem {
  name: string;
  href?: string;
  icon: React.ElementType;
  children?: NavItem[];
  roles?: string[]; // Roles que pueden ver este item
  badge?: string;
  /** Abre en pestaña nueva (estilo Alegra POS) sin sacar al usuario del ERP */
  opensInNewTab?: boolean;
}

// Navegación alineada al mockup Emitia ERP (14 módulos principales)
const baseNavItems: NavItem[] = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Ventas', href: '/ventas', icon: FileText },
  {
    name: 'Facturación',
    icon: Receipt,
    children: [
      { name: 'Emitir factura', href: '/facturacion/emitir', icon: FileSpreadsheet },
      { name: 'Facturas de venta', href: '/facturas', icon: Receipt },
      { name: 'Presupuestos', href: '/presupuestos', icon: FileCheck },
      { name: 'Remitos', href: '/facturacion/remito', icon: Truck },
      { name: 'Tickets', href: '/tickets', icon: Printer },
      { name: 'Recurrentes', href: '/facturacion/recurrentes', icon: Repeat },
    ],
  },
  { name: 'POS', href: '/pdv', icon: ShoppingCart, badge: 'PDV', opensInNewTab: true },
  { name: 'Clientes', href: '/clientes', icon: Users },
  { name: 'Productos', href: '/inventario', icon: Package },
  { name: 'Compras', href: '/compras', icon: Truck },
  {
    name: 'Stock',
    icon: Warehouse,
    children: [
      { name: 'Control de stock', href: '/inventario', icon: Package },
      { name: 'Ajustes', href: '/inventario/ajustes', icon: SlidersHorizontal },
      { name: 'Depósitos', href: '/inventario/depositos', icon: Warehouse },
      { name: 'Categorías', href: '/inventario/categorias', icon: Layers },
    ],
  },
  {
    name: 'Tesorería',
    icon: Landmark,
    children: [
      { name: 'Bancos y cajas', href: '/tesoreria', icon: Landmark },
      { name: 'Conciliaciones', href: '/bancos/conciliacion', icon: Scale },
      { name: 'Cuentas corrientes', href: '/cuentas-corrientes', icon: Wallet },
      { name: 'Transacciones', href: '/transacciones', icon: CreditCard },
    ],
  },
  {
    name: 'Contabilidad',
    icon: BookMarked,
    children: [
      { name: 'Libro diario', href: '/contabilidad/libro-diario', icon: BookMarked },
      { name: 'Plan de cuentas', href: '/contabilidad/plan-cuentas', icon: BookOpen },
      { name: 'Asiento manual', href: '/contabilidad/asientos', icon: PenLine },
      { name: 'Libro IVA', href: '/libro-iva', icon: BookOpen },
    ],
  },
  { name: 'Reportes', href: '/reportes', icon: BarChart3 },
  {
    name: 'CRM',
    icon: Contact,
    children: [
      { name: 'Clientes', href: '/clientes', icon: Users },
      { name: 'Contactos', href: '/contactos', icon: Contact },
      { name: 'Prospectos', href: '/contactos', icon: UserCheck },
      { name: 'Vendedores', href: '/vendedores', icon: UserCheck },
    ],
  },
  { name: 'Documentos', href: '/documentos', icon: FileCheck },
  {
    name: 'Configuración',
    icon: Settings,
    roles: ['company_admin', 'superadmin'],
    children: [
      { name: 'Empresa', href: '/configuracion', icon: Building2 },
      { name: 'Integraciones', href: '/configuracion/integraciones', icon: Plug },
      { name: 'ARCA/AFIP', href: '/configuracion/afip', icon: Shield },
      { name: 'Puntos de Venta', href: '/configuracion/puntos-venta', icon: ShoppingCart },
    ],
  },
  { name: 'Contador IA', href: '/contador-ia', icon: Sparkles },
  { name: 'Bandeja', href: '/bandeja', icon: Inbox },
];

// Items de administración de empresa (company_admin y superadmin)
const companyAdminItems: NavItem[] = [
  {
    name: 'Mi Empresa',
    icon: UserCog,
    roles: ['company_admin'],
    children: [
      { name: 'Usuarios', href: '/admin/usuarios', icon: Users },
    ]
  },
];

// Items de super administración (solo superadmin)
const superadminItems: NavItem[] = [
  {
    name: 'Administración',
    icon: Crown,
    roles: ['superadmin'],
    children: [
      { name: 'Panel Admin', href: '/admin', icon: Shield },
      { name: 'Empresas', href: '/admin/empresas', icon: Building2 },
      { name: 'Usuarios Global', href: '/admin/usuarios', icon: Users },
    ]
  },
];

const ROLE_LABELS: Record<string, string> = {
  superadmin: 'Super Admin',
  company_admin: 'Administrador',
  contador: 'Contador',
  user: 'Usuario',
};

export function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession() || {};
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedItems, setExpandedItems] = useState<string[]>([]);

  const userRole = (session?.user as any)?.role || 'user';
  const userName = session?.user?.name || 'Usuario';
  const roleLabel = ROLE_LABELS[userRole] || 'Usuario';
  const userInitial = userName.charAt(0).toUpperCase();

  const navLinkClass = (isActive: boolean, depth: number) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 ${
      isActive
        ? 'bg-[#2563EB] text-white shadow-md shadow-blue-900/30'
        : 'text-slate-400 hover:bg-slate-800/80 hover:text-white'
    } ${collapsed ? 'justify-center' : ''} ${depth > 0 ? 'py-2' : ''}`;

  const navParentClass = (isActive: boolean) =>
    `w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 ${
      isActive
        ? 'bg-slate-800 text-white'
        : 'text-slate-400 hover:bg-slate-800/80 hover:text-white'
    } ${collapsed ? 'justify-center' : ''}`;

  // Filtrar items según el rol del usuario
  const navItems = useMemo(() => {
    const items: NavItem[] = [];
    
    // Filtrar items base por rol
    baseNavItems.forEach(item => {
      if (!item.roles || item.roles.includes(userRole)) {
        items.push(item);
      }
    });

    // Agregar items de company_admin
    if (userRole === 'company_admin') {
      companyAdminItems.forEach(item => {
        if (!item.roles || item.roles.includes(userRole)) {
          items.push(item);
        }
      });
    }

    // Agregar items de superadmin
    if (userRole === 'superadmin') {
      superadminItems.forEach(item => {
        if (!item.roles || item.roles.includes(userRole)) {
          items.push(item);
        }
      });
    }

    return items;
  }, [userRole]);

  // Auto-expand menu if current path is in submenu
  useEffect(() => {
    navItems.forEach(item => {
      if (item.children) {
        const isChildActive = item.children.some(child => pathname === child.href);
        if (isChildActive && !expandedItems.includes(item.name)) {
          setExpandedItems(prev => [...prev, item.name]);
        }
      }
    });
  }, [pathname, navItems]);

  const toggleExpand = (name: string) => {
    setExpandedItems(prev => 
      prev.includes(name) 
        ? prev.filter(i => i !== name) 
        : [...prev, name]
    );
  };

  const isItemActive = (item: NavItem): boolean => {
    if (item.opensInNewTab) return false;
    if (item.href) {
      const base = item.href.split('?')[0];
      if (pathname === base || pathname.startsWith(base + '/')) return true;
      if (item.href.includes('?') && pathname === base) return true;
      return pathname === item.href;
    }
    if (item.children) {
      return item.children.some(child => pathname === child.href);
    }
    return false;
  };

  const renderNavItem = (item: NavItem, depth: number = 0) => {
    const Icon = item.icon;
    const isActive = isItemActive(item);
    const isExpanded = expandedItems.includes(item.name);
    const hasChildren = item.children && item.children.length > 0;

    if (hasChildren) {
      return (
        <div key={item.name}>
          <button
            onClick={() => toggleExpand(item.name)}
            className={navParentClass(isActive)}
          >
            <Icon className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-blue-400' : ''}`} />
            {!collapsed && (
              <>
                <span className="flex-1 text-left font-medium text-sm">{item.name}</span>
                <ChevronDown 
                  className={`w-4 h-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} 
                />
              </>
            )}
          </button>
          {!collapsed && isExpanded && (
            <div className="ml-4 mt-1 space-y-1 border-l-2 border-slate-700 pl-3">
              {item.children?.map(child => renderNavItem(child, depth + 1))}
            </div>
          )}
        </div>
      );
    }

    return (
      item.opensInNewTab && item.href ? (
        <a
          key={item.href}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => setMobileOpen(false)}
          className={navLinkClass(isActive, depth)}
          title={collapsed ? `${item.name} (nueva pestaña)` : 'Abre el Punto de Venta en una nueva pestaña'}
        >
          <Icon className={`w-5 h-5 flex-shrink-0 ${depth > 0 ? 'w-4 h-4' : ''}`} />
          {!collapsed && (
            <>
              <span className={`flex-1 font-medium ${depth > 0 ? 'text-sm' : 'text-sm'}`}>{item.name}</span>
              {item.badge && (
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-300">
                  {item.badge}
                </span>
              )}
              <ExternalLink className="w-3.5 h-3.5 flex-shrink-0 opacity-50" aria-hidden />
            </>
          )}
        </a>
      ) : (
      <Link
        key={item.href}
        href={item.href!}
        onClick={() => setMobileOpen(false)}
        className={navLinkClass(isActive, depth)}
        title={collapsed ? item.name : undefined}
      >
        <Icon className={`w-5 h-5 flex-shrink-0 ${depth > 0 ? 'w-4 h-4' : ''}`} />
        {!collapsed && (
          <>
            <span className={`flex-1 font-medium ${depth > 0 ? 'text-sm' : 'text-sm'}`}>{item.name}</span>
            {item.badge && (
              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-300">
                {item.badge}
              </span>
            )}
          </>
        )}
      </Link>
      )
    );
  };

  const sidebarContent = (
    <>
      {/* Header */}
      <div className={`p-4 border-b border-slate-800 ${collapsed ? 'flex items-center justify-center' : ''}`}>
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between'}`}>
          {!collapsed ? (
            <BrandLogo variant="white" size="sm" href="/dashboard" />
          ) : (
            <BrandLogo variant="icon" size="md" href="/dashboard" />
          )}
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.map(item => renderNavItem(item))}
      </div>

      {/* Perfil de usuario (mockup Emitia ERP) */}
      {!collapsed && session?.user && (
        <div className="border-t border-slate-800 p-4">
          <div className="flex items-center gap-3 rounded-lg bg-slate-800/50 px-3 py-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-sm font-semibold text-white">
              {userInitial}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{userName}</p>
              <p className="truncate text-xs text-slate-400">{roleLabel}</p>
            </div>
          </div>
        </div>
      )}

      {/* Collapse Toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="hidden lg:flex absolute -right-3 top-20 w-6 h-6 bg-slate-800 border border-slate-700 rounded-full shadow-sm items-center justify-center text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
      >
        {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
      </button>
    </>
  );

  return (
    <>
      {/* Mobile Menu Button */}
      <button
        onClick={() => setMobileOpen(!mobileOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-white rounded-lg shadow-lg border border-gray-200"
      >
        {mobileOpen ? (
          <X className="w-6 h-6 text-gray-600" />
        ) : (
          <Menu className="w-6 h-6 text-gray-600" />
        )}
      </button>

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div 
          className="lg:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Sidebar */}
      <aside
        className={`lg:hidden fixed left-0 top-0 bottom-0 w-72 bg-[#0F172A] shadow-xl z-50 transform transition-transform duration-300 ease-in-out ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } flex flex-col`}
      >
        {sidebarContent}
      </aside>

      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-[#0F172A] border-r border-slate-800 transition-all duration-300 relative ${
          collapsed ? 'w-20' : 'w-64'
        } min-h-screen`}
      >
        {sidebarContent}
      </aside>
    </>
  );
}
