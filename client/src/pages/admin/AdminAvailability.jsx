import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarRange, Lock, Plus, Wand2, X } from 'lucide-react';
import { availabilityApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/client';
import { useToast } from '../../components/ui/Toast';
import { addDays, cn, formatDate, formatTime, generateSlots, toDateInput } from '../../lib/utils';
import {
  Button, Card, CardContent, CardHeader, CardTitle, ErrorAlert, Field, Input, PageHeader, Select, Spinner,
} from '../../components/ui';

export default function AdminAvailability() {
  const toast = useToast();
  const today = toDateInput();
  const [date, setDate] = useState(today);
  const [slots, setSlots] = useState([]); // ["10:00", ...]
  const [booked, setBooked] = useState(new Set());
  const [original, setOriginal] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [gen, setGen] = useState({ start: '10:00', end: '18:30', step: 30 });
  const [newSlot, setNewSlot] = useState('');
  const [days, setDays] = useState([]);

  const loadDays = useCallback(async () => {
    try {
      setDays(await availabilityApi.range({ from: today, to: addDays(today, 30) }));
    } catch {
      /* the overview is a convenience; the editor still works */
    }
  }, [today]);

  const loadDate = useCallback(async () => {
    setLoading(true);
    setError('');
    setSaveError('');
    try {
      const data = await availabilityApi.forDate(date);
      const times = data.slots.map((s) => s.time);
      setSlots(times);
      setOriginal(times);
      setBooked(new Set(data.slots.filter((s) => s.booked).map((s) => s.time)));
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load availability'));
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => { loadDate(); }, [loadDate]);
  useEffect(() => { loadDays(); }, [loadDays]);

  const dirty = useMemo(() => slots.join() !== original.join(), [slots, original]);
  const sortUnique = (arr) => [...new Set(arr)].sort();

  const applyGenerated = (mode) => {
    if (gen.start >= gen.end) return setSaveError('Start time must be before end time.');
    setSaveError('');
    const generated = generateSlots(gen.start, gen.end, Number(gen.step));
    // Replacing never drops booked slots
    setSlots(mode === 'replace' ? sortUnique([...generated, ...booked]) : sortUnique([...slots, ...generated]));
  };

  const addSingle = () => {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(newSlot)) return setSaveError('Enter a valid time.');
    setSaveError('');
    setSlots(sortUnique([...slots, newSlot]));
    setNewSlot('');
  };

  const save = async (targetDates = [date]) => {
    setSaving(true);
    setSaveError('');
    const failures = [];
    for (const d of targetDates) {
      try {
        await availabilityApi.set(d, slots);
      } catch (err) {
        failures.push(`${formatDate(d)}: ${getErrorMessage(err)}`);
      }
    }
    setSaving(false);
    if (failures.length) setSaveError(failures.join(' • '));
    const ok = targetDates.length - failures.length;
    if (ok) toast.success(ok === 1 ? 'Availability saved' : `Availability saved for ${ok} days`);
    if (ok) setOriginal(slots);
    loadDays();
  };

  const copyToWeek = () => save(Array.from({ length: 7 }, (_, i) => addDays(date, i)));

  return (
    <>
      <PageHeader title="Availability" description="Choose which time slots customers can book on each day." />

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <CardTitle>{formatDate(date)}</CardTitle>
              <p className="text-sm text-stone-500">
                {slots.length} slot{slots.length === 1 ? '' : 's'} · {booked.size} booked
              </p>
            </div>
            <Input type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} className="sm:w-48" aria-label="Date" />
          </CardHeader>
          <CardContent className="space-y-5">
            <ErrorAlert message={error} onRetry={loadDate} />

            {/* Generator */}
            <div className="rounded-lg border border-stone-200 bg-stone-50 p-4">
              <p className="mb-3 flex items-center gap-2 text-sm font-medium"><Wand2 className="h-4 w-4" /> Generate slots</p>
              <div className="grid grid-cols-3 gap-3">
                <Field label="From"><Input type="time" value={gen.start} onChange={(e) => setGen({ ...gen, start: e.target.value })} /></Field>
                <Field label="To"><Input type="time" value={gen.end} onChange={(e) => setGen({ ...gen, end: e.target.value })} /></Field>
                <Field label="Every">
                  <Select value={gen.step} onChange={(e) => setGen({ ...gen, step: e.target.value })}>
                    {[15, 20, 30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} min</option>)}
                  </Select>
                </Field>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => applyGenerated('replace')}>Replace all</Button>
                <Button size="sm" variant="secondary" onClick={() => applyGenerated('merge')}>Add to existing</Button>
              </div>
            </div>

            {/* Slot chips */}
            {loading ? (
              <Spinner className="py-6" />
            ) : (
              <div>
                <div className="mb-3 flex items-end gap-2">
                  <Field label="Add a single slot">
                    <Input type="time" value={newSlot} onChange={(e) => setNewSlot(e.target.value)} className="w-36" />
                  </Field>
                  <Button variant="secondary" onClick={addSingle}><Plus className="h-4 w-4" /> Add</Button>
                  {slots.length > 0 && (
                    <Button variant="ghost" className="ml-auto text-red-600" onClick={() => setSlots(sortUnique([...booked]))}>
                      Clear unbooked
                    </Button>
                  )}
                </div>
                {slots.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">
                    No slots — the salon is closed for bookings on this day.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {slots.map((t) => {
                      const isBooked = booked.has(t);
                      return (
                        <span
                          key={t}
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm',
                            isBooked ? 'border-sky-200 bg-sky-50 text-sky-800' : 'border-stone-300 bg-white'
                          )}
                        >
                          {formatTime(t)}
                          {isBooked ? (
                            <Lock className="h-3.5 w-3.5" aria-label="Booked — can't remove" />
                          ) : (
                            <button onClick={() => setSlots(slots.filter((s) => s !== t))} aria-label={`Remove ${t}`} className="rounded-full p-0.5 text-stone-400 hover:bg-stone-100 hover:text-red-600">
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <ErrorAlert message={saveError} />

            <div className="flex flex-wrap justify-end gap-2 border-t border-stone-200 pt-4">
              <Button variant="ghost" onClick={() => setSlots(original)} disabled={!dirty || saving}>Reset</Button>
              <Button variant="secondary" onClick={copyToWeek} loading={saving} title="Apply these slots to this day and the next 6 days">
                <CalendarRange className="h-4 w-4" /> Save for 7 days
              </Button>
              <Button onClick={() => save()} loading={saving} disabled={!dirty}>Save</Button>
            </div>
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader><CardTitle className="text-base">Next 30 days</CardTitle></CardHeader>
          <CardContent>
            {days.length === 0 ? (
              <p className="text-sm text-stone-500">No days configured yet.</p>
            ) : (
              <ul className="max-h-[480px] space-y-1 overflow-y-auto">
                {days.map((d) => (
                  <li key={d.date}>
                    <button
                      onClick={() => setDate(d.date)}
                      className={cn(
                        'flex w-full items-center justify-between rounded-md px-3 py-2 text-sm hover:bg-stone-100',
                        d.date === date && 'bg-brand-50 text-brand-700'
                      )}
                    >
                      <span>{formatDate(d.date)}</span>
                      <span className="text-xs text-stone-500">{d.slots.length} slots</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
