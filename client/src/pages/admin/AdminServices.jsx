import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { servicesApi } from '../../api/endpoints';
import { getErrorMessage, getFieldErrors } from '../../api/client';
import { useToast } from '../../components/ui/Toast';
import { useDebounce } from '../../lib/hooks';
import { formatDuration, formatPrice } from '../../lib/utils';
import {
  Badge, Button, Card, ConfirmDialog, EmptyState, ErrorAlert, Field, Input, Modal, PageHeader, Pagination, Spinner, Textarea,
} from '../../components/ui';

const EMPTY = { name: '', description: '', durationMinutes: 30, price: 0, isActive: true };

function validate(f) {
  const e = {};
  if (f.name.trim().length < 2) e.name = 'Name must be at least 2 characters';
  const d = Number(f.durationMinutes);
  if (!Number.isInteger(d) || d < 5 || d > 480) e.durationMinutes = 'Duration must be 5–480 minutes';
  const p = Number(f.price);
  if (f.price === '' || Number.isNaN(p) || p < 0) e.price = 'Price must be 0 or more';
  return e;
}

function ServiceForm({ open, initial, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [saving, setSaving] = useState(false);
  const isEdit = !!initial?._id;

  useEffect(() => {
    if (open) {
      setForm(initial ? { ...EMPTY, ...initial } : EMPTY);
      setErrors({});
      setApiError('');
    }
  }, [open, initial]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const v = validate(form);
    setErrors(v);
    if (Object.keys(v).length) return;

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      durationMinutes: Number(form.durationMinutes),
      price: Number(form.price),
      isActive: form.isActive,
    };

    setSaving(true);
    setApiError('');
    try {
      if (isEdit) await servicesApi.update(initial._id, payload);
      else await servicesApi.create(payload);
      toast.success(isEdit ? 'Service updated' : 'Service created');
      onSaved();
    } catch (err) {
      setApiError(getErrorMessage(err, 'Could not save service'));
      setErrors(getFieldErrors(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => !saving && onClose()}
      title={isEdit ? 'Edit service' : 'Add service'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form="service-form" loading={saving}>{isEdit ? 'Save changes' : 'Create service'}</Button>
        </>
      }
    >
      <form id="service-form" onSubmit={submit} className="space-y-4" noValidate>
        <ErrorAlert message={apiError} />
        <Field label="Name" htmlFor="svc-name" error={errors.name}>
          <Input id="svc-name" value={form.name} onChange={set('name')} error={errors.name} />
        </Field>
        <Field label="Description" htmlFor="svc-desc" error={errors.description}>
          <Textarea id="svc-desc" rows={3} maxLength={500} value={form.description} onChange={set('description')} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Duration (min)" htmlFor="svc-dur" error={errors.durationMinutes}>
            <Input id="svc-dur" type="number" min={5} max={480} step={5} value={form.durationMinutes} onChange={set('durationMinutes')} error={errors.durationMinutes} />
          </Field>
          <Field label="Price (₹)" htmlFor="svc-price" error={errors.price}>
            <Input id="svc-price" type="number" min={0} step="1" value={form.price} onChange={set('price')} error={errors.price} />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.isActive} onChange={set('isActive')} className="h-4 w-4 accent-brand-600" />
          Active (visible to customers)
        </label>
      </form>
    </Modal>
  );
}

export default function AdminServices() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search);
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ loading: true, error: '', items: [], meta: null });
  const [editing, setEditing] = useState(null); // null = closed, {} = new, service = edit
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const res = await servicesApi.list({ page, limit: 10, search: debounced || undefined, includeInactive: true });
      setState({ loading: false, error: '', items: res.data, meta: res.meta });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: getErrorMessage(err, 'Could not load services') }));
    }
  }, [page, debounced]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => setPage(1), [debounced]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await servicesApi.remove(toDelete._id);
      toast.success('Service deleted');
      setToDelete(null);
      if (state.items.length === 1 && page > 1) setPage((p) => p - 1);
      else load();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete service'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Manage services"
        description="Add, edit or remove the services customers can book."
        actions={<Button onClick={() => setEditing({})}><Plus className="h-4 w-4" /> Add service</Button>}
      />

      <div className="relative mb-4 w-full sm:w-80">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
        <Input placeholder="Search services…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <ErrorAlert message={state.error} onRetry={load} className="mb-4" />

      {state.loading ? (
        <Spinner />
      ) : state.items.length === 0 && !state.error ? (
        <EmptyState icon={Sparkles} title="No services found" action={<Button onClick={() => setEditing({})}>Add your first service</Button>} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Service</th>
                  <th className="px-4 py-3 font-medium">Duration</th>
                  <th className="px-4 py-3 font-medium">Price</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {state.items.map((s) => (
                  <tr key={s._id} className="hover:bg-stone-50/60">
                    <td className="px-4 py-3">
                      <p className="font-medium">{s.name}</p>
                      <p className="line-clamp-1 max-w-xs text-xs text-stone-500">{s.description}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{formatDuration(s.durationMinutes)}</td>
                    <td className="whitespace-nowrap px-4 py-3">{formatPrice(s.price)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={s.isActive ? 'completed' : 'cancelled'}>{s.isActive ? 'active' : 'inactive'}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setEditing(s)} aria-label={`Edit ${s.name}`}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setToDelete(s)} aria-label={`Delete ${s.name}`} className="text-red-600">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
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

      <ServiceForm
        open={editing !== null}
        initial={editing?._id ? editing : null}
        onClose={() => setEditing(null)}
        onSaved={() => { setEditing(null); load(); }}
      />

      <ConfirmDialog
        open={!!toDelete}
        title="Delete service?"
        message={toDelete && `"${toDelete.name}" will be permanently removed. Past bookings keep their history.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => !deleting && setToDelete(null)}
      />
    </>
  );
}
