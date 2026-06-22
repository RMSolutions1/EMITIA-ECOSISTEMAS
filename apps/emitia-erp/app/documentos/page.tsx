import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { DocumentosClient } from './documentos-client';

export default async function DocumentosPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect('/login');

  return (
    <main className="p-4 md:p-6 lg:p-8">
      <DocumentosClient />
    </main>
  );
}
