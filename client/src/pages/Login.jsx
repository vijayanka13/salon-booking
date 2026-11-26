import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage, getFieldErrors } from '../api/client';
import { Button, Card, CardContent, ErrorAlert, Field, Input } from '../components/ui';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});

    const local = {};
    if (!form.email.trim()) local.email = 'Email is required';
    if (!form.password) local.password = 'Password is required';
    if (Object.keys(local).length) return setFieldErrors(local);

    setLoading(true);
    try {
      const user = await login(form);
      const fallback = user.role === 'admin' ? '/admin/appointments' : '/services';
      const from = location.state?.from?.pathname;
      // Don't send a customer to an admin page they were bounced from (or vice versa)
      const target = from && (user.role === 'admin') === from.startsWith('/admin') ? from : fallback;
      navigate(target + (location.state?.from?.search || ''), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Login failed'));
      setFieldErrors(getFieldErrors(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-semibold">Welcome back</h1>
        <p className="mt-1 text-sm text-stone-500">Log in to book and manage your appointments.</p>
      </div>
      <Card>
        <CardContent className="p-6">
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <ErrorAlert message={error} />
            <Field label="Email" htmlFor="email" error={fieldErrors.email}>
              <Input id="email" name="email" type="email" autoComplete="email" value={form.email} onChange={onChange} error={fieldErrors.email} />
            </Field>
            <Field label="Password" htmlFor="password" error={fieldErrors.password}>
              <Input id="password" name="password" type="password" autoComplete="current-password" value={form.password} onChange={onChange} error={fieldErrors.password} />
            </Field>
            <Button type="submit" className="w-full" loading={loading}>
              Log in
            </Button>
          </form>
          <p className="mt-5 text-center text-sm text-stone-500">
            New here?{' '}
            <Link to="/register" state={location.state} className="font-medium text-brand-700 hover:underline">
              Create an account
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
