import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { LogOut, Menu, Scissors, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Badge, Button } from './ui';
import { cn } from '../lib/utils';

const linkClass = ({ isActive }) =>
  cn(
    'rounded-md px-3 py-2 text-sm font-medium transition-colors',
    isActive ? 'bg-brand-50 text-brand-700' : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
  );

export default function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const [open, setOpen] = useState(false);

  // Role-aware links: customers never see admin links and vice versa
  const links = [{ to: '/services', label: 'Services' }];
  if (user && !isAdmin) {
    links.push({ to: '/book', label: 'Book' }, { to: '/my-appointments', label: 'My Appointments' });
  }
  if (isAdmin) {
    links.push(
      { to: '/admin/appointments', label: 'Appointments' },
      { to: '/admin/services', label: 'Manage Services' },
      { to: '/admin/availability', label: 'Availability' }
    );
  }

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2 font-semibold text-stone-900">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-white">
            <Scissors className="h-4 w-4" />
          </span>
          Luxe Salon
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} className={linkClass}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <div className="text-right">
                <p className="text-sm font-medium leading-tight">{user.name}</p>
                {isAdmin && <Badge tone="brand">admin</Badge>}
              </div>
              <Button variant="ghost" size="sm" onClick={() => logout()}>
                <LogOut className="h-4 w-4" /> Logout
              </Button>
            </>
          ) : (
            <>
              <Link to="/login">
                <Button variant="ghost" size="sm">Log in</Button>
              </Link>
              <Link to="/register">
                <Button size="sm">Sign up</Button>
              </Link>
            </>
          )}
        </div>

        <button
          className="rounded-md p-2 text-stone-600 hover:bg-stone-100 md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-label="Toggle menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-stone-200 bg-white px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1" onClick={() => setOpen(false)}>
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className={linkClass}>
                {l.label}
              </NavLink>
            ))}
            <div className="mt-2 border-t border-stone-200 pt-2">
              {user ? (
                <Button variant="secondary" className="w-full" onClick={() => logout()}>
                  <LogOut className="h-4 w-4" /> Logout ({user.name})
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Link to="/login" className="flex-1">
                    <Button variant="secondary" className="w-full">Log in</Button>
                  </Link>
                  <Link to="/register" className="flex-1">
                    <Button className="w-full">Sign up</Button>
                  </Link>
                </div>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
