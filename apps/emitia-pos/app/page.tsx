import PosClient from '@/components/pos-client';

export default function PosPage() {
  return (
    <div>
      <header className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
        <h1 className="font-bold text-lg">EMITIA POS</h1>
        <a
          href={process.env.NEXT_PUBLIC_ERP_API_URL || 'http://localhost:3000'}
          className="text-sm text-blue-400 hover:underline"
        >
          Abrir ERP
        </a>
      </header>
      <PosClient />
    </div>
  );
}
