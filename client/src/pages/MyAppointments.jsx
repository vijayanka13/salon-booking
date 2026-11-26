import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, CalendarDays, Clock, History } from 'lucide-react';
import { appointmentsApi } from '../api/endpoints';
import { getErrorMessage } from '../api/client';
import { useToast } from '../components/ui/Toast';
import { cn, formatDate, formatDuration, formatPrice, formatTime } from '../lib/utils';
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorAlert, PageHeader, Spinner } from '../components/ui';

function AppointmentCard({ appt, onCancel }) {
  return (
    <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold">{appt.service?.name || appt.serviceName}</h3>
          <Badge tone={appt.status}>{appt.status}</Badge>
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-600">
          <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4" />{formatDate(appt.date)}</span>
          <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" />{formatTime(appt.slot)} · {formatDuration(appt.durationAtBooking)}</span>
          <span>{formatPrice(appt.priceAtBooking)}</span>
        </div>
        {appt.notes && <p className="mt-2 text-sm text-stone-500">“{appt.notes}”</p>}
      </div>
      {onCancel && (
        <Button variant="secondary" size="sm" onClick={() => onCancel(appt)} className="text-red-700">
          Cancel
        </Button>
      )}
    </Card>
  );
}

export default function MyAppointments() {
  const toast = useToast();
  const [tab, setTab] = useState('upcoming');
  const [state, setState] = useState({ loading: true, error: '', upcoming: [], past: [] });
  const [toCancel, setToCancel] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const data = await appointmentsApi.mine('all');
      setState({ loading: false, error: '', upcoming: data.upcoming, past: data.past });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: getErrorMessage(err, 'Could not load appointments') }));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const confirmCancel = async () => {
    setCancelling(true);
    try {
      await appointmentsApi.cancel(toCancel._id);
      toast.success('Appointment cancelled');
      setToCancel(null);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not cancel appointment'));
    } finally {
      setCancelling(false);
    }
  };

  const list = tab === 'upcoming' ? state.upcoming : state.past;
  const tabs = [
    { id: 'upcoming', label: 'Upcoming', icon: CalendarCheck, count: state.upcoming.length },
    { id: 'past', label: 'Past', icon: History, count: state.past.length },
  ];

  return (
    <>
      <PageHeader
        title="My appointments"
        description="See what's coming up and your booking history."
        actions={<Link to="/book"><Button>New booking</Button></Link>}
      />

      <div className="mb-5 inline-flex rounded-lg border border-stone-200 bg-white p-1" role="tablist">
        {tabs.map(({ id, label, icon: Icon, count }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              'inline-flex items-center gap-2 rounded-md px-4 py-1.5 text-sm font-medium transition-colors',
              tab === id ? 'bg-brand-600 text-white' : 'text-stone-600 hover:bg-stone-100'
            )}
          >
            <Icon className="h-4 w-4" /> {label}
            {!state.loading && <span className="text-xs opacity-80">({count})</span>}
          </button>
        ))}
      </div>

      <ErrorAlert message={state.error} onRetry={load} className="mb-4" />

      {state.loading ? (
        <Spinner label="Loading appointments…" />
      ) : list.length === 0 && !state.error ? (
        <EmptyState
          icon={tab === 'upcoming' ? CalendarCheck : History}
          title={tab === 'upcoming' ? 'No upcoming appointments' : 'No past appointments'}
          description={tab === 'upcoming' ? 'Book a service to see it here.' : 'Completed and cancelled visits will show here.'}
          action={tab === 'upcoming' && <Link to="/book"><Button>Book now</Button></Link>}
        />
      ) : (
        <div className="space-y-3">
          {list.map((a) => (
            <AppointmentCard key={a._id} appt={a} onCancel={tab === 'upcoming' ? setToCancel : undefined} />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!toCancel}
        title="Cancel appointment?"
        message={
          toCancel &&
          `${toCancel.serviceName} on ${formatDate(toCancel.date)} at ${formatTime(toCancel.slot)} will be cancelled and the slot released.`
        }
        confirmLabel="Cancel appointment"
        loading={cancelling}
        onConfirm={confirmCancel}
        onClose={() => !cancelling && setToCancel(null)}
      />
    </>
  );
}
