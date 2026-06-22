'use client';

import { useCallback, useEffect, useState } from 'react';
import { format, formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  StickyNote,
} from 'lucide-react';
import toast from 'react-hot-toast';

interface Activity {
  id: string;
  type: string;
  subject: string;
  description?: string | null;
  status: string;
  dueDate?: string | null;
  createdAt: string;
  completedAt?: string | null;
  user?: { name?: string | null };
}

interface ActivityTimelineProps {
  customerId: string | null;
  customerName?: string;
}

const typeConfig: Record<string, { icon: typeof Phone; label: string; color: string }> = {
  call: { icon: Phone, label: 'Llamada', color: 'bg-blue-100 text-blue-600' },
  email: { icon: Mail, label: 'Email', color: 'bg-purple-100 text-purple-600' },
  meeting: { icon: Calendar, label: 'Reunión', color: 'bg-green-100 text-green-600' },
  note: { icon: StickyNote, label: 'Nota', color: 'bg-yellow-100 text-yellow-600' },
  task: { icon: CheckCircle2, label: 'Tarea', color: 'bg-orange-100 text-orange-600' },
};

export function ActivityTimeline({ customerId, customerName }: ActivityTimelineProps) {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ type: 'note', subject: '', description: '' });

  const fetchActivities = useCallback(async () => {
    if (!customerId) {
      setActivities([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/activities?customerId=${customerId}&limit=30`);
      if (res.ok) {
        const data = await res.json();
        setActivities(Array.isArray(data) ? data : []);
      }
    } catch {
      console.error('Error al cargar actividades');
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    fetchActivities();
  }, [fetchActivities]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId || !form.subject.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/activities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: form.type,
          subject: form.subject.trim(),
          description: form.description || null,
          customerId,
        }),
      });
      if (res.ok) {
        toast.success('Actividad registrada');
        setForm({ type: 'note', subject: '', description: '' });
        setShowForm(false);
        fetchActivities();
      } else {
        const data = await res.json();
        toast.error(data.error || 'Error al crear actividad');
      }
    } catch {
      toast.error('Error al crear actividad');
    } finally {
      setSubmitting(false);
    }
  };

  if (!customerId) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6 h-full">
        <div className="flex items-center gap-2 mb-4">
          <MessageSquare className="w-5 h-5 text-gray-400" />
          <h3 className="font-semibold text-gray-900">Actividad</h3>
        </div>
        <p className="text-sm text-gray-500">
          Seleccioná un cliente de la lista para ver su historial de interacciones.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 flex flex-col h-full max-h-[calc(100vh-12rem)]">
      <div className="p-4 border-b border-gray-100 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-blue-600 flex-shrink-0" />
            <h3 className="font-semibold text-gray-900 truncate">Actividad</h3>
          </div>
          {customerName && (
            <p className="text-xs text-gray-500 mt-0.5 truncate">{customerName}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors flex-shrink-0"
          title="Nueva actividad"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="p-4 border-b border-gray-100 bg-gray-50/50 space-y-3">
          <select
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          >
            <option value="note">Nota</option>
            <option value="call">Llamada</option>
            <option value="email">Email</option>
            <option value="meeting">Reunión</option>
            <option value="task">Tarea</option>
          </select>
          <input
            type="text"
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            placeholder="Asunto..."
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Detalle (opcional)"
            rows={2}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm resize-none"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 px-3 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      )}

      <div className="flex-1 overflow-y-auto p-4">
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
          </div>
        ) : activities.length === 0 ? (
          <p className="text-sm text-gray-500 text-center py-8">
            Sin actividades registradas. Agregá la primera interacción.
          </p>
        ) : (
          <ol className="relative border-l border-gray-200 ml-3 space-y-6">
            {activities.map((activity) => {
              const config = typeConfig[activity.type] || typeConfig.note;
              const Icon = config.icon;
              const date = activity.completedAt || activity.dueDate || activity.createdAt;
              return (
                <li key={activity.id} className="ml-6">
                  <span
                    className={`absolute -left-3 flex items-center justify-center w-6 h-6 rounded-full ring-4 ring-white ${config.color}`}
                  >
                    <Icon className="w-3 h-3" />
                  </span>
                  <div className="bg-gray-50 rounded-lg p-3 border border-gray-100">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-gray-900">{activity.subject}</p>
                      {activity.status === 'completed' && (
                        <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0" />
                      )}
                    </div>
                    {activity.description && (
                      <p className="text-xs text-gray-600 mt-1 line-clamp-3">{activity.description}</p>
                    )}
                    <div className="flex items-center gap-2 mt-2 text-xs text-gray-400">
                      <Clock className="w-3 h-3" />
                      <span title={format(new Date(date), 'PPpp', { locale: es })}>
                        {formatDistanceToNow(new Date(date), { addSuffix: true, locale: es })}
                      </span>
                      {activity.user?.name && (
                        <>
                          <span>·</span>
                          <span>{activity.user.name}</span>
                        </>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}
