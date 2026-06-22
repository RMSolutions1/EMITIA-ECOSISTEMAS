import type { Metadata } from 'next';
import Link from 'next/link';
import { Toaster } from 'react-hot-toast';
import './globals.css';

export const metadata: Metadata = {
  title: 'EMITIA Admin',
  description: 'Panel de administración del ecosistema EMITIA',
};

const nav = [
  { href: '/admin/dashboard', label: 'Dashboard' },
  { href: '/admin/empresas', label: 'Empresas' },
  { href: '/admin/usuarios', label: 'Usuarios' },
  { href: '/admin/sistema', label: 'Sistema' },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <header className="bg-gray-900 text-white">
          <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-6">
            <Link href="/admin/dashboard" className="font-bold text-lg">
              EMITIA Admin
            </Link>
            <nav className="flex gap-4 text-sm">
              {nav.map((item) => (
                <Link key={item.href} href={item.href} className="text-gray-300 hover:text-white">
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main>{children}</main>
        <Toaster position="top-right" />
      </body>
    </html>
  );
}
