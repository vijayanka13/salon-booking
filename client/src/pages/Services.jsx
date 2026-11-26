import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Search, Sparkles } from 'lucide-react';
import { servicesApi } from '../api/endpoints';
import { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../lib/hooks';
import { formatDuration, formatPrice } from '../lib/utils';
import { Button, Card, EmptyState, ErrorAlert, Input, PageHeader, Pagination, Spinner } from '../components/ui';

export default function Services() {
  const { isAdmin } = useAuth();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const debounced = useDebounce(search);
  const [state, setState] = useState({ loading: true, error: '', items: [], meta: null });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      const res = await servicesApi.list({ page, limit: 9, search: debounced || undefined });
      setState({ loading: false, error: '', items: res.data, meta: res.meta });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: getErrorMessage(err, 'Could not load services') }));
    }
  }, [page, debounced]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => setPage(1), [debounced]);

  return (
    <>
      <PageHeader
        title="Our services"
        description="Pick a service, then choose a date and time that suits you."
        actions={
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <Input
              placeholder="Search services…"
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search services"
            />
          </div>
        }
      />

      <ErrorAlert message={state.error} onRetry={load} className="mb-4" />

      {state.loading ? (
        <Spinner label="Loading services…" />
      ) : state.items.length === 0 && !state.error ? (
        <EmptyState
          icon={Sparkles}
          title={debounced ? 'No services match your search' : 'No services yet'}
          description={debounced ? 'Try a different keyword.' : 'Check back soon.'}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {state.items.map((s) => (
            <Card key={s._id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-lg font-semibold">{s.name}</h3>
                <span className="whitespace-nowrap text-lg font-semibold text-brand-700">{formatPrice(s.price)}</span>
              </div>
              <p className="mt-2 flex-1 text-sm text-stone-600">{s.description || 'No description.'}</p>
              <div className="mt-4 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-sm text-stone-500">
                  <Clock className="h-4 w-4" /> {formatDuration(s.durationMinutes)}
                </span>
                {isAdmin ? (
                  <Link to="/admin/services">
                    <Button variant="secondary" size="sm">Manage</Button>
                  </Link>
                ) : (
                  <Link to={`/book?service=${s._id}`}>
                    <Button size="sm">Book now</Button>
                  </Link>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <div className="mt-6">
        <Pagination meta={state.meta} onPageChange={setPage} />
      </div>
    </>
  );
}
