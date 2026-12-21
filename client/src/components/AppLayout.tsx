import { Link, NavLink, Outlet } from 'react-router-dom';
import { USER_ROLE_CHOICES } from '@cropcare/shared';
import type { ComponentType } from 'react';
import { useAuth } from '../auth/AuthContext';
import {
  BookIcon,
  FarmIcon,
  HomeIcon,
  LeafIcon,
  LogOutIcon,
  PlusIcon,
} from './ui/Icons';
import type { IconProps } from './ui/Icons';

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<IconProps>;
  end?: boolean;
}

const PRIMARY_NAV: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: HomeIcon },
  { to: '/farms', label: 'Farms', icon: FarmIcon },
  { to: '/about', label: 'How it works', icon: BookIcon },
];

const MOBILE_NAV: NavItem[] = [
  { to: '/dashboard', label: 'Home', icon: HomeIcon },
  { to: '/farms', label: 'Farms', icon: FarmIcon },
  { to: '/observations/new', label: 'Record', icon: PlusIcon },
  { to: '/about', label: 'Guide', icon: BookIcon },
];

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function roleLabel(role: string): string {
  return USER_ROLE_CHOICES.find((choice) => choice.value === role)?.label ?? 'Farmer';
}

export function AppLayout() {
  const { user, logout } = useAuth();
  if (!user) return null;

  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <header className="site-header">
        <div className="header-inner">
          <Link to="/dashboard" className="brand" aria-label="CropCare Insight home">
            <span className="brand-mark">
              <LeafIcon size={21} />
            </span>
            <span className="brand-text">
              <strong>CropCare</strong>
              <span>Insight</span>
            </span>
          </Link>

          <nav className="main-nav" aria-label="Main navigation">
            {PRIMARY_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                <item.icon size={17} />
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="user-menu">
            <span className="avatar" aria-hidden="true">
              {initials(user.displayName)}
            </span>
            <span className="user-name">
              <strong>{user.displayName}</strong>
              <span>{roleLabel(user.role)}</span>
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={logout}
              aria-label="Sign out"
            >
              <LogOutIcon size={16} />
              <span className="hide-sm">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="page">
        <Outlet />
      </main>

      <footer className="site-footer">
        <p>
          Preliminary, rule-based decision support — not a diagnosis or a substitute for
          expert inspection.
        </p>
        <Link to="/about">Read how the score works</Link>
      </footer>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {MOBILE_NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `mobile-nav-link${isActive ? ' active' : ''}${
                item.to === '/observations/new' ? ' mobile-nav-primary' : ''
              }`
            }
          >
            <item.icon size={20} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
