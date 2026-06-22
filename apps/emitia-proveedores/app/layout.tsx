import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'Portal Proveedores — EMITIA',
  description: 'Gestión de órdenes y facturas para proveedores',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <header className="bg-white border-b">
          <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
            <Link href="/" className="font-bold text-violet-600">
              EMITIA Proveedores
            </Link>
            <nav className="flex gap-4 text-sm">
              <Link href="/login">Ingresar</Link>
              <Link href="/ordenes">Órdenes</Link>
              <Link href="/facturas">Facturas</Link>
            </nav>
          </div>
        </header>
        <main className="max-w-4xl mx-auto px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
