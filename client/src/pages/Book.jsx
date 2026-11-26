import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarDays, CalendarX2, Clock, RefreshCw } from 'lucide-react';
import { appointmentsApi, availabilityApi, servicesApi } from '../api/endpoints';
import { getErrorMessage } from '../api/client';
import { useToast } from '../components/ui/Toast';
import { addDays, cn, formatDate, formatDuration, formatPrice, formatTime, toDateInput } from '../lib/utils';
import {
  Button, Card, CardContent, CardHeader, CardTitle, EmptyState, ErrorAlert, Field, Input, PageHeader, Select, Spinner, Textarea,
} from '../components/ui';

export default function Book() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const today = toDateInput();

  const [services, setServices] = useState({ loading: true, error: '', items: [] });
  const serviceId = params.get('service') || '';
  const [date, setDate] = useState(today);
  const [slots, setSlots] = useState({ loading: false, error: '', items: [] });
  const [selectedSlot, setSelectedSlot] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookError, setBookError] = useState('');

  const loadServices = useCallback(async () => {
    setServices((s) => ({ ...s, loading: true, error: '' }));
    try {
      const res = await servicesApi.list({ limit: 100 });
      setServices({ loading: false, error: '', items: res.data });
    } catch (err) {
      setServices({ loading: false, error: getErrorMessage(err, 'Could not load services'), items: [] });
    }
  }, []);

  const loadSlots = useCallback(async () => {
    if (!date) return;
    setSlots((s) => ({ ...s, loading: true, error: '' }));
    try {
      const data = await availabilityApi.forDate(date);
      setSlots({ loading: false, error: '', items: data.slots });
    } catch (err) {
      setSlots({ loading: false, error: getErrorMessage(err, 'Could not load time slots'), items: [] });
    }
  }, [date]);

  useEffect(() => { loadServices(); }, [loadServices]);
  useEffect(() => {
    setSelectedSlot('');
    loadSlots();
  }, [loadSlots]);

  const service = useMemo(() => services.items.find((s) => s._id === serviceId), [services.items, serviceId]);
  const availableCount = slots.items.filter((s) => s.state === 'available').length;

  const setService = (id) => setParams(id ? { service: id } : {}, { replace: true });

  const onBook = async () => {
    setBookError('');
    if (!serviceId) return setBookError('Please choose a service.');
    if (!selectedSlot) return setBookError('Please choose a time slot.');

    setSubmitting(true);
    try {
      await appointmentsApi.book({ serviceId, date, slot: selectedSlot, notes: notes.trim() || undefined });
      toast.success(`Booked ${service?.name} on ${formatDate(date)} at ${formatTime(selectedSlot)}`);
      navigate('/my-appointments');
    } catch (err) {
      setBookError(getErrorMessage(err, 'Booking failed'));
      // 409 = someone grabbed the slot first; refresh so the UI shows it as taken
      if (err.response?.status === 409) {
        setSelectedSlot('');
        loadSlots();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHeader title="Book an appointment" description="Choose a service, a date and an open time slot." />

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {/* Step 1: service */}
          <Card>
            <CardHeader><CardTitle>1. Service</CardTitle></CardHeader>
            <CardContent>
              <ErrorAlert message={services.error} onRetry={loadServices} className="mb-3" />
              {services.loading ? (
                <Spinner label="Loading services…" className="py-4" />
              ) : (
                <Select value={serviceId} onChange={(e) => setService(e.target.value)} aria-label="Service">
                  <option value="">Select a service…</option>
                  {services.items.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name} · {formatDuration(s.durationMinutes)} · {formatPrice(s.price)}
                    </option>
                  ))}
                </Select>
              )}
            </CardContent>
          </Card>

          {/* Step 2: date & slot */}
          <Card>
            <CardHeader className="flex items-center justify-between gap-3">
              <CardTitle>2. Date &amp; time</CardTitle>
              <Button variant="ghost" size="sm" onClick={loadSlots} disabled={slots.loading} aria-label="Refresh slots">
                <RefreshCw className={cn('h-4 w-4', slots.loading && 'animate-spin')} /> Refresh
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <Field label="Date" htmlFor="date">
                  <Input
                    id="date"
                    type="date"
                    min={today}
                    max={addDays(today, 60)}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="sm:w-48"
                  />
                </Field>
                <div className="flex gap-2">
                  {[0, 1, 2].map((n) => {
                    const d = addDays(today, n);
                    return (
                      <Button key={d} variant={d === date ? 'primary' : 'secondary'} size="sm" onClick={() => setDate(d)}>
                        {n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : formatDate(d).split(',')[0]}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <ErrorAlert message={slots.error} onRetry={loadSlots} />

              {slots.loading ? (
                <Spinner label="Loading time slots…" className="py-6" />
              ) : slots.items.length === 0 && !slots.error ? (
                <EmptyState icon={CalendarX2} title="No slots on this day" description="The salon hasn't opened this date for booking. Try another day." />
              ) : (
                <>
                  <p className="text-sm text-stone-500">
                    {availableCount} of {slots.items.length} slots available on {formatDate(date)}
                  </p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                    {slots.items.map(({ time, state }) => {
                      const disabled = state !== 'available';
                      const selected = selectedSlot === time;
                      return (
                        <button
                          key={time}
                          type="button"
                          disabled={disabled}
                          onClick={() => setSelectedSlot(time)}
                          aria-pressed={selected}
                          title={state === 'booked' ? 'Already booked' : state === 'past' ? 'Time has passed' : 'Available'}
                          className={cn(
                            'rounded-lg border px-2 py-2 text-sm font-medium transition-colors',
                            selected && 'border-brand-600 bg-brand-600 text-white',
                            !selected && !disabled && 'border-stone-300 bg-white hover:border-brand-500 hover:bg-brand-50',
                            disabled && 'cursor-not-allowed border-stone-200 bg-stone-100 text-stone-400 line-through'
                          )}
                        >
                          {formatTime(time)}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Summary */}
        <Card className="h-fit lg:sticky lg:top-24">
          <CardHeader><CardTitle>Summary</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-stone-500">Service</dt>
                <dd className="text-right font-medium">{service?.name || '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="flex items-center gap-1 text-stone-500"><CalendarDays className="h-4 w-4" /> Date</dt>
                <dd className="font-medium">{formatDate(date)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="flex items-center gap-1 text-stone-500"><Clock className="h-4 w-4" /> Time</dt>
                <dd className="font-medium">{selectedSlot ? formatTime(selectedSlot) : '—'}</dd>
              </div>
              {service && (
                <>
                  <div className="flex justify-between gap-3">
                    <dt className="text-stone-500">Duration</dt>
                    <dd>{formatDuration(service.durationMinutes)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-stone-200 pt-2 text-base">
                    <dt className="font-medium">Total</dt>
                    <dd className="font-semibold text-brand-700">{formatPrice(service.price)}</dd>
                  </div>
                </>
              )}
            </dl>
            <Field label="Notes (optional)" htmlFor="notes">
              <Textarea id="notes" rows={3} maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything we should know?" />
            </Field>
            <ErrorAlert message={bookError} />
            <Button className="w-full" size="lg" onClick={onBook} loading={submitting} disabled={!serviceId || !selectedSlot}>
              Confirm booking
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
