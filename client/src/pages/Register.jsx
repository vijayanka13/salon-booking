import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage, getFieldErrors } from '../api/client';
import { Button, Card, CardContent, ErrorAlert, Field, Input } from '../components/ui';

function validate(form) {
  const e = {};
  if (form.name.trim().length < 2) e.name = 'Name must be at least 2 characters';
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = 'Please enter a valid email';
  if (form.password.length < 8) e.password = 'Password must be at least 8 characters';
  else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password))
    e.password = 'Password must contain a letter and a number';
  if (form.confirm !== form.password) e.confirm = 'Passwords do not match';
  return e;
}

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const local = validate(form);
    setFieldErrors(local);
    if (Object.keys(local).length) return;

    setLoading(true);
    try {
      const { confirm, ...payload } = form;
      if (!payload.phone) delete payload.phone;
      await register(payload);
      const from = location.state?.from;
      navigate(from && !from.pathname.startsWith('/admin') ? from.pathname + (from.search || '') : '/services', {
        replace: true,
      });
    } catch (err) {
      // Show the API's message (e.g. "An account with this email already exists.")
      setError(getErrorMessage(err, 'Registration failed'));
      setFieldErrors(getFieldErrors(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-semibold">Create your account</h1>
        <p className="mt-1 text-sm text-stone-500">Book appointments in a few clicks.</p>
      </div>
      <Card>
        <CardContent className="p-6">
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <ErrorAlert message={error} />
            <Field label="Full name" htmlFor="name" error={fieldErrors.name}>
              <Input id="name" name="name" autoComplete="name" value={form.name} onChange={onChange} error={fieldErrors.name} />
            </Field>
            <Field label="Email" htmlFor="email" error={fieldErrors.email}>
              <Input id="email" name="email" type="email" autoComplete="email" value={form.email} onChange={onChange} error={fieldErrors.email} />
            </Field>
            <Field label="Phone (optional)" htmlFor="phone" error={fieldErrors.phone}>
              <Input id="phone" name="phone" type="tel" autoComplete="tel" value={form.phone} onChange={onChange} error={fieldErrors.phone} />
            </Field>
            <Field label="Password" htmlFor="password" error={fieldErrors.password} hint="At least 8 characters, with a letter and a number.">
              <Input id="password" name="password" type="password" autoComplete="new-password" value={form.password} onChange={onChange} error={fieldErrors.password} />
            </Field>
            <Field label="Confirm password" htmlFor="confirm" error={fieldErrors.confirm}>
              <Input id="confirm" name="confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={onChange} error={fieldErrors.confirm} />
            </Field>
            <Button type="submit" className="w-full" loading={loading}>
              Create account
            </Button>
          </form>
          <p className="mt-5 text-center text-sm text-stone-500">
            Already have an account?{' '}
            <Link to="/login" state={location.state} className="font-medium text-brand-700 hover:underline">
              Log in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
