import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { VentasClient } from './ventas-client';

export default async function VentasPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect('/login');
  }

  return (
    <main className="p-4 lg:p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Ventas</h1>
        <p className="text-gray-600 mt-2">Presupuestos, pedidos, remitos, facturas y cobros en un solo lugar</p>
      </div>
      <VentasClient />
    </main>
  );
}
