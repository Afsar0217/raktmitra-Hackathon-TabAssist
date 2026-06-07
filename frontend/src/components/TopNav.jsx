import { NavLink, Link } from 'react-router-dom';
import { LayoutDashboard, Users, HeartPulse, Droplets, Bot, Menu, X, User } from 'lucide-react';
import { useState } from 'react';
import BrandLogo from './BrandLogo';

const dashLinks = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/donors', label: 'Donors', icon: Users },
  { to: '/dashboard/patients', label: 'Patients', icon: HeartPulse },
  { to: '/dashboard/requests', label: 'Blood Requests', icon: Droplets },
  { to: '/dashboard/agent', label: 'AI Agent', icon: Bot },
];

const landingLinks = [
  { href: '#impact', label: 'Impact' },
  { href: '#how-it-works', label: 'How it Works' },
  { href: '#technology', label: 'Technology' },
];

export default function TopNav({ variant = 'dashboard' }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-surface border-b border-outline-variant/40">
      <div className="container-app">
        <div className="flex items-center justify-between h-16 gap-4">
          <BrandLogo to={variant === 'dashboard' ? '/dashboard' : '/'} />

          {variant === 'landing' && (
            <nav className="hidden md:flex items-center gap-8">
              {landingLinks.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  className="text-sm font-medium text-text-body hover:text-primary-container transition-colors"
                >
                  {l.label}
                </a>
              ))}
            </nav>
          )}

          {variant === 'dashboard' && (
            <nav className="hidden lg:flex items-center gap-8 absolute left-1/2 -translate-x-1/2">
              {dashLinks.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) =>
                    `relative py-5 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'text-primary-container'
                        : 'text-text-body hover:text-text-heading'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {link.label}
                      {isActive && (
                        <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-container rounded-full" />
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          )}

          <div className="flex items-center gap-3">
            {variant === 'dashboard' && (
              <div className="hidden sm:flex w-9 h-9 rounded-full bg-surface-container border border-outline-variant/50 items-center justify-center">
                <User className="w-4 h-4 text-secondary" strokeWidth={2} />
              </div>
            )}
            {variant === 'landing' ? (
              <Link
                to="/dashboard"
                className="text-sm font-semibold text-primary-container hover:text-primary transition-colors"
              >
                Dashboard
              </Link>
            ) : (
              <Link to="/" className="hidden sm:inline text-xs text-text-body hover:text-navy lg:hidden">
                Home
              </Link>
            )}
            {variant === 'dashboard' && (
              <button
                type="button"
                className="lg:hidden p-2 rounded-lg hover:bg-surface-low"
                onClick={() => setMobileOpen(!mobileOpen)}
                aria-label="Menu"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            )}
          </div>
        </div>

        {variant === 'dashboard' && mobileOpen && (
          <nav className="lg:hidden pb-4 flex flex-col gap-1 border-t border-outline-variant/30 pt-3">
            {dashLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium border-l-4 ${
                    isActive
                      ? 'border-primary-container bg-primary-fixed/30 text-primary-container'
                      : 'border-transparent text-secondary'
                  }`
                }
              >
                <link.icon className="w-4 h-4" />
                {link.label}
              </NavLink>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}
