import { useCallback, useEffect, useState } from 'react';
import { CalendarSearch, Check, Search, UserX, X } from 'lucide-react';
import { appointmentsApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/client';
import { useToast } from '../../components/ui/Toast';
import { useDebounce } from '../../lib/hooks';
import { formatDate, formatPrice, formatTime } from '../../lib/utils';
import {
  Badge, Button, Card, ConfirmDialog, EmptyState, ErrorAlert, Input, PageHeader, Pagination, Select, Spinner,
} from '../../components/ui';

const STATUSES = ['booked', 'completed', 'no-show', 'cancelled'];

export default function AdminAppointments() {
  const toast = useToast();
  const [filters, setFilters] = useState({ date: '', status: '', search: '' });
  const [page, setPage] = useState(1);
  const search = useDebounce(filters.search);
  const [state, setState] = useState({ loading: true, error: '', items: [], meta: null });
  const [busyId, setBusyId] = useState(null);
  const [action, setAction] = useState(null); // { appt, type: 'completed' | 'no-show' | 'cancel' }

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const res = await appointmentsApi.list({
        page,
        limit: 10,
        date: filters.date || undefined,
        status: filters.status || undefined,
        search: search || undefined,
      });
      setState({ loading: false, error: '', items: res.data, meta: res.meta });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: getErrorMessage(err, 'Could not load appointments') }));
    }
  }, [page, filters.date, filters.status, search]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => setPage(1), [filters.date, filters.status, search]);

  const setFilter = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));
  const hasFilters = filters.date || filters.status || filters.search;

  const runAction = async () => {
    const { appt, type } = action;
    setBusyId(appt._id);
    try {
      const updated = type === 'cancel' ? await appointmentsApi.cancel(appt._id) : await appointmentsApi.setStatus(appt._id, type);
      // Update in place so the row doesn't jump around
      setState((s) => ({ ...s, items: s.items.map((i) => (i._id === appt._id ? { ...i, status: updated.status } : i)) }));
      toast.success(`Marked as ${updated.status}`);
      setAction(null);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update appointment'));
    } finally {
      setBusyId(null);
    }
  };

  const labels = { completed: 'Mark completed', 'no-show': 'Mark no-show', cancel: 'Cancel appointment' };

  return (
    <>
      <PageHeader title="Appointments" description="All bookings across the salon." />

      <Card className="mb-4 p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_180px_180px_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <Input placeholder="Search customer or service…" className="pl-9" value={filters.search} onChange={setFilter('search')} aria-label="Search" />
          </div>
          <Input type="date" value={filters.date} onChange={setFilter('date')} aria-label="Filter by date" />
          <Select value={filters.status} onChange={setFilter('status')} aria-label="Filter by status">
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <Button variant="ghost" disabled={!hasFilters} onClick={() => setFilters({ date: '', status: '', search: '' })}>
            Clear
          </Button>
        </div>
      </Card>

      <ErrorAlert message={state.error} onRetry={load} className="mb-4" />

      {state.loading ? (
        <Spinner label="Loading appointments…" />
      ) : state.items.length === 0 && !state.error ? (
        <EmptyState icon={CalendarSearch} title="No appointments found" description={hasFilters ? 'Try changing the filters.' : 'Bookings will appear here.'} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-4 py-3 font-medium">When</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Service</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {state.items.map((a) => (
                  <tr key={a._id} className="hover:bg-stone-50/60">
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="font-medium">{formatDate(a.date)}</p>
                      <p className="text-xs text-stone-500">{formatTime(a.slot)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{a.user?.name || 'Deleted user'}</p>
                      <p className="text-xs text-stone-500">{a.user?.email}{a.user?.phone ? ` · ${a.user.phone}` : ''}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p>{a.service?.name || a.serviceName}</p>
                      <p className="text-xs text-stone-500">{formatPrice(a.priceAtBooking)}</p>
                    </td>
                    <td className="px-4 py-3"><Badge tone={a.status}>{a.status}</Badge></td>
                    <td className="px-4 py-3">
                      {a.status === 'booked' ? (
                        <div className="flex justify-end gap-1">
                          <Button size="sm" variant="ghost" className="text-emerald-700" disabled={busyId === a._id} onClick={() => setAction({ appt: a, type: 'completed' })} title="Mark completed">
                            <Check className="h-4 w-4" /><span className="hidden xl:inline">Done</span>
                          </Button>
                          <Button size="sm" variant="ghost" className="text-amber-700" disabled={busyId === a._id} onClick={() => setAction({ appt: a, type: 'no-show' })} title="Mark no-show">
                            <UserX className="h-4 w-4" /><span className="hidden xl:inline">No-show</span>
                          </Button>
                          <Button size="sm" variant="ghost" className="text-red-600" disabled={busyId === a._id} onClick={() => setAction({ appt: a, type: 'cancel' })} title="Cancel">
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <p className="text-right text-xs text-stone-400">—</p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <div className="mt-4">
        <Pagination meta={state.meta} onPageChange={setPage} />
      </div>

      <ConfirmDialog
        open={!!action}
        title={action ? `${labels[action.type]}?` : ''}
        message={action && `${action.appt.user?.name || 'Customer'} · ${action.appt.serviceName} · ${formatDate(action.appt.date)} at ${formatTime(action.appt.slot)}`}
        confirmLabel={action ? labels[action.type] : ''}
        variant={action?.type === 'completed' ? 'success' : 'danger'}
        loading={!!busyId}
        onConfirm={runAction}
        onClose={() => !busyId && setAction(null)}
      />
    </>
  );
}
