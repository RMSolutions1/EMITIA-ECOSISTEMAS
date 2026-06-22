import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'EMITIA — Facturación y gestión para Argentina',
  description: 'ERP, facturación electrónica ARCA/AFIP, POS e inventario.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
