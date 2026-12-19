import { NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LayoutDashboard, Package, ShoppingCart, Users, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ADMIN_ROUTE_PATHS } from '../app/routePaths';

const navItems = [
  { icon: LayoutDashboard, labelKey: 'nav.dashboard', fallback: 'Dashboard', path: ADMIN_ROUTE_PATHS.root },
  { icon: Package, labelKey: 'nav.inventory', fallback: 'Inventory', path: ADMIN_ROUTE_PATHS.inventory },
  { icon: ShoppingCart, labelKey: 'nav.quickPos', fallback: 'POS', path: ADMIN_ROUTE_PATHS.quickPos },
  {
    icon: Users,
    labelKey: 'nav.customerLedgerShort',
    fallback: 'Customers',
    ariaLabelKey: 'nav.customerLedger',
    ariaLabelFallback: 'Customer Ledger',
    path: ADMIN_ROUTE_PATHS.customerLedger,
  },
  { icon: Wallet, labelKey: 'nav.finance', fallback: 'Finance', path: ADMIN_ROUTE_PATHS.finance },
];

export function BottomNav() {
  const location = useLocation();
  const { t } = useTranslation();

  // Hide on login page
  if (location.pathname === ADMIN_ROUTE_PATHS.login) return null;

  return (
    <nav className="mobile-bottom-nav" aria-label="Primary destinations">
      <div className="mobile-bottom-nav__items">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path || 
                          location.pathname.startsWith(item.path + '/');
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={cn(
                'mobile-bottom-nav__link',
                isActive && 'is-active'
              )}
              aria-current={isActive ? 'page' : undefined}
              aria-label={
                item.ariaLabelKey
                  ? t(item.ariaLabelKey, item.ariaLabelFallback)
                  : t(item.labelKey, item.fallback)
              }
            >
              <item.icon size={20} strokeWidth={isActive ? 2.5 : 2} aria-hidden="true" />
              <span>{t(item.labelKey, item.fallback)}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
