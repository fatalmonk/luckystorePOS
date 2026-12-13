import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from 'react';
import { clsx } from "clsx";
import { NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/AuthContext';
import { ADMIN_ROUTE_PATHS } from '../app/routePaths';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { Logo } from './ui/Logo';
import { 
  ChevronLeft, ChevronRight, GitBranch, LayoutDashboard, ShoppingCart, 
  Package, Warehouse, PlusCircle, Wallet, Users, PhoneCall, Settings, 
  LogOut, Monitor, Receipt, Bell, BarChart3, ShoppingBag, TrendingDown,
  Database, Banknote, ChevronDown, ChevronUp, ShieldCheck, Send, Languages, Palette,
  type LucideIcon
} from 'lucide-react';

interface SidebarNewProps {
  isMobile: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  hidden: boolean;
  onClose: () => void;
}

interface NavItem {
  icon: LucideIcon;
  label: string;
  path: string;
  children?: { label: string; path: string }[];
}

interface NavGroup {
  id: string;
  titleKey: string;
  icon: LucideIcon;
  items: NavItem[];
}

function useNavGroups(canManagePurchases: boolean): NavGroup[] {
  const { t } = useTranslation();
  return useMemo(() => [
    {
      id: 'operations',
      titleKey: 'nav.groupOperations', // "Operations" or fallback
      icon: LayoutDashboard,
      items: [
        { icon: LayoutDashboard, label: t('nav.dashboard', 'Dashboard'), path: ADMIN_ROUTE_PATHS.root },
        { icon: Monitor, label: t('nav.quickPos', 'Quick POS'), path: ADMIN_ROUTE_PATHS.quickPos },
        { icon: ShoppingBag, label: t('nav.deliveryOrders', 'Delivery Orders'), path: ADMIN_ROUTE_PATHS.deliveryOrders },
        { icon: ShoppingCart, label: t('nav.sales', 'Sales History'), path: ADMIN_ROUTE_PATHS.sales },
      ]
    },
    {
      id: 'inventory',
      titleKey: 'nav.groupInventory', // "Inventory"
      icon: Package,
      items: [
        { icon: Warehouse, label: t('nav.inventory', 'Inventory'), path: ADMIN_ROUTE_PATHS.inventory, children: [
          { label: t('nav.list', 'List'), path: ADMIN_ROUTE_PATHS.inventory },
          { label: t('nav.categories', 'Categories'), path: ADMIN_ROUTE_PATHS.categories },
          { label: t('nav.stockHistory', 'Stock History'), path: ADMIN_ROUTE_PATHS.stockHistory },
          { label: t('nav.missingImages', 'Missing Images'), path: ADMIN_ROUTE_PATHS.missingImages },
        ] },
        ...(canManagePurchases ? [{ icon: PlusCircle, label: t('nav.purchase', 'Purchase'), path: ADMIN_ROUTE_PATHS.purchase, children: [
          { label: t('nav.newEntry', 'New Entry'), path: ADMIN_ROUTE_PATHS.purchase },
          { label: t('nav.purchaseHistory', 'Purchase History'), path: ADMIN_ROUTE_PATHS.purchaseHistory },
        ] }] : []),
        { icon: TrendingDown, label: t('nav.competitorPrices', 'Competitor Prices'), path: ADMIN_ROUTE_PATHS.competitorPrices },
      ]
    },
    {
      id: 'finance',
      titleKey: 'nav.groupFinance', // "Finance & Accounting"
      icon: Wallet,
      items: [
        { icon: BarChart3, label: t('nav.financeWorkspace', 'Finance Workspace'), path: ADMIN_ROUTE_PATHS.finance },
        { icon: Wallet, label: t('nav.supplierLedger', 'Supplier Ledger'), path: ADMIN_ROUTE_PATHS.supplierLedger },
        { icon: Users, label: t('nav.customerLedger', 'Customer Ledger'), path: ADMIN_ROUTE_PATHS.customerLedger },
        { icon: PhoneCall, label: t('nav.collections', 'Collections'), path: ADMIN_ROUTE_PATHS.collections },
        { icon: Banknote, label: t('nav.otherIncome', 'Other Income'), path: ADMIN_ROUTE_PATHS.otherIncome },
      ]
    },
    {
      id: 'management',
      titleKey: 'nav.groupManagement', // "Management"
      icon: ShieldCheck,
      items: [
        { icon: BarChart3, label: t('nav.reports', 'Reports'), path: ADMIN_ROUTE_PATHS.reports },
        { icon: Users, label: t('nav.manageStaff', 'Manage Staff'), path: ADMIN_ROUTE_PATHS.staff },
        { icon: Database, label: t('nav.dataManagement', 'Data Management'), path: ADMIN_ROUTE_PATHS.importAlias, children: [
          { label: t('nav.importProducts', 'Import Products'), path: ADMIN_ROUTE_PATHS.importProducts },
          { label: t('nav.importParties', 'Import Parties'), path: ADMIN_ROUTE_PATHS.importParties },
        ] },
      ]
    },
    {
      id: 'system',
      titleKey: 'nav.groupSystem', // "System"
      icon: Settings,
      items: [
        { icon: Settings, label: t('nav.settings', 'Settings'), path: ADMIN_ROUTE_PATHS.settings },
        { icon: Palette, label: t('nav.canva', 'Canva connection'), path: ADMIN_ROUTE_PATHS.canvaConnect },
        { icon: Bell, label: t('nav.reminders', 'Reminders'), path: ADMIN_ROUTE_PATHS.reminders },
        { icon: Send, label: t('nav.socialPost', 'Social Post'), path: ADMIN_ROUTE_PATHS.socialPost },
        { icon: Languages, label: t('nav.translations'), path: ADMIN_ROUTE_PATHS.translations },
      ]
    }
  ], [t, canManagePurchases]);
}

export const SidebarNew: React.FC<SidebarNewProps> = ({ 
  isMobile, 
  collapsed, 
  onToggleCollapse, 
  hidden, 
  onClose 
}) => {
  const { signOut, user } = useAuth();
  const canManagePurchases = user?.role === 'admin' || user?.role === 'manager';
  const userName = user?.name?.trim() || 'User';
  const userInitial = userName.charAt(0).toUpperCase();
  const navGroups = useNavGroups(canManagePurchases);
  const location = useLocation();
  const { t } = useTranslation();
  const sidebarRef = useRef<HTMLElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Chrome vertical tab behavior: on mobile the slide-out drawer is always expanded; on desktop when collapsed, hover expands the drawer
  const isExpandedView = isMobile ? true : (!collapsed || isHovered);

  const handleMouseEnter = () => {
    if (!isMobile && collapsed) {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = setTimeout(() => {
        setIsHovered(true);
      }, 50);
    }
  };

  const handleMouseLeave = () => {
    if (!isMobile) {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = setTimeout(() => {
        setIsHovered(false);
      }, 120);
    }
  };

  useGSAP(() => {
    if (isMobile && !hidden && sidebarRef.current) {
      // Staggered reveal of nav items when mobile sidebar opens
      gsap.fromTo(
        gsap.utils.toArray('.nav-reveal-item'),
        { y: 30, opacity: 0, scale: 0.95 },
        { 
          y: 0, 
          opacity: 1, 
          scale: 1,
          duration: 0.6, 
          stagger: 0.05, 
          ease: 'power3.out',
          clearProps: 'all' // prevents sticking on transform
        }
      );
    }
  }, [hidden, isMobile]);

  // Move keyboard focus into the drawer when it opens on mobile.
  useEffect(() => {
    if (!isMobile || hidden) return;
    const frame = window.requestAnimationFrame(() => sidebarRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [hidden, isMobile]);

  // Helper to check if a route is active or if any child sub-route is active
  const isRouteActive = useCallback((path: string, hasChildren = false) => {
    if (hasChildren) {
      return location.pathname.startsWith(path);
    }
    if (path === '/') {
      return location.pathname === '/';
    }
    return location.pathname === path || location.pathname.startsWith(path + '/');
  }, [location.pathname]);

  // Helper to check if any item in a nav group is active
  const isGroupActive = useCallback((group: NavGroup) => {
    return group.items.some(item => {
      if (isRouteActive(item.path, !!item.children)) return true;
      if (item.children) {
        return item.children.some(child => isRouteActive(child.path));
      }
      return false;
    });
  }, [isRouteActive]);

  // State to track which accordions are manually toggled / expanded
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  // Auto-expand the group that contains the active route
  useLayoutEffect(() => {
    const activeGroup = navGroups.find(group => isGroupActive(group));
    if (activeGroup) {
      // Defer state update to avoid cascading renders warning
      setTimeout(() => {
        setExpandedGroups(prev => ({
          ...prev,
          [activeGroup.id]: true
        }));
      }, 0);
    }
  }, [location.pathname, navGroups, isGroupActive]);

  const toggleGroup = (groupId: string) => {
    setExpandedGroups(prev => ({
      ...prev,
      [groupId]: !prev[groupId]
    }));
  };

  return (
    <>
      {/* Mobile overlay backdrop */}
      {isMobile && !hidden && (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={onClose}
        />
      )}
      <aside
        ref={sidebarRef}
        id="primary-navigation-drawer"
        tabIndex={-1}
        data-state={hidden ? 'closed' : 'open'}
        aria-label="Primary navigation"
        aria-hidden={isMobile && hidden ? true : undefined}
        inert={isMobile && hidden ? true : undefined}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={clsx(
          'sidebar',
          hidden ? 'sidebar--hidden' : '',
          !isMobile && collapsed ? 'sidebar-collapsed' : '',
          !isMobile && collapsed && isHovered ? 'sidebar-hover-expanded' : '',
          '!bg-warm-surface !border-warm-border-warm flex flex-col transition-all duration-200 ease-smooth'
        )}
      >
        {/* Sidebar Header */}
        <div className={clsx('p-4 border-b border-warm-border-warm flex items-center justify-between gap-3 nav-reveal-item', !isExpandedView && 'flex-col justify-center')}>
          <div className="flex items-center gap-3 min-w-0">
            <Logo collapsed={!isExpandedView} />
            {isExpandedView && (
              <div className="flex flex-col min-w-0">
                <p className="text-[9px] text-warm-muted font-bold uppercase tracking-widest opacity-75 truncate mt-0.5">Admin Portal</p>
              </div>
            )}
          </div>
        </div>

        {/* Navigation Groups / Accordions */}
        <div className="sidebar-nav-container !p-3 flex flex-col gap-2 scrollbar-hide">
          {navGroups.map((group) => {
            const isExpanded = !!expandedGroups[group.id];
            const isAnyActive = isGroupActive(group);

            return (
              <div key={group.id} className="flex flex-col gap-1 border-b border-warm-border-warm/20 pb-2 last:border-0 last:pb-0 nav-reveal-item">
                {!isExpandedView ? (
                  // Collapsed Single Column Mode: Clean icon triggers
                  <div className="flex flex-col gap-1 items-center">
                    {group.items.map((item) => {
                      const isActive = isRouteActive(item.path, !!item.children);
                      return (
                        <NavLink
                          key={item.path}
                          to={item.path}
                          onClick={() => { if (isMobile) onClose?.(); }}
                          className={clsx(
                            'flex items-center justify-center size-10 rounded-lg transition-all duration-200',
                            isActive
                              ? 'bg-warm-accent text-white shadow-sm'
                              : 'text-warm-muted hover:bg-warm-border-warm hover:text-warm-fg'
                          )}
                          title={item.label}
                          aria-label={item.label}
                          aria-current={isActive ? 'page' : undefined}
                        >
                          <item.icon size={18} className="flex-shrink-0" />
                        </NavLink>
                      );
                    })}
                  </div>
                ) : (
                  // Expanded Mode: Collapsible Accordion Group
                  <>
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.id)}
                      aria-expanded={isExpanded}
                      aria-controls={`nav-group-${group.id}`}
                      className={clsx(
                        'w-full flex items-center justify-between py-2 px-3 rounded-lg text-left transition-all duration-200',
                        isAnyActive 
                          ? 'bg-warm-accent/5 text-warm-accent font-semibold' 
                          : 'text-warm-muted hover:bg-warm-border-warm/50 hover:text-warm-fg'
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <group.icon size={16} className={clsx('flex-shrink-0', isAnyActive ? 'text-warm-accent' : 'text-warm-dim')} />
                        <span className="text-xs uppercase tracking-wider font-bold truncate">
                          {group.titleKey.startsWith('nav.') ? t(group.titleKey, group.titleKey.replace('nav.group', '')) : group.titleKey}
                        </span>
                      </div>
                      <div className="flex-shrink-0 text-warm-dim">
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </div>
                    </button>

                    {/* Accordion Content */}
                    <nav id={`nav-group-${group.id}`} hidden={!isExpanded} aria-label={group.titleKey.startsWith('nav.') ? t(group.titleKey, group.titleKey.replace('nav.group', '')) : group.titleKey} className="flex flex-col gap-1 pl-2 mt-1 border-l border-warm-border-warm/40 ml-4 animate-fade-in transition-all duration-200">
                        {group.items.map((item) => {
                          const isActive = isRouteActive(item.path, !!item.children);
                          return (
                            <div key={item.path} className="flex flex-col gap-1">
                              <NavLink
                                to={item.path}
                                onClick={() => { if (isMobile) onClose?.(); }}
                                className={clsx(
                                  'flex items-center gap-2.5 py-1.5 px-2.5 rounded-md transition-all duration-200 text-xs font-semibold',
                                  isActive
                                    ? 'bg-warm-bg text-warm-accent border-l-[3px] border-warm-accent pl-[7px]'
                                    : 'text-warm-muted hover:bg-warm-border-warm/40 hover:text-warm-fg'
                                )}
                                end={!item.children}
                                aria-current={isActive ? 'page' : undefined}
                              >
                                <item.icon size={15} className="flex-shrink-0" />
                                <span className="truncate">{item.label}</span>
                              </NavLink>

                              {/* Render children sub-menus */}
                              {item.children && (
                                <div className="sidebar-nav-children ml-5 border-l border-warm-border-warm/60 pl-2.5 my-0.5 flex flex-col gap-1">
                                  {item.children.map((child) => {
                                    const isChildActive = isRouteActive(child.path);
                                    return (
                                      <NavLink
                                        key={child.path}
                                        to={child.path}
                                        onClick={() => { if (isMobile) onClose?.(); }}
                                        className={clsx(
                                          'text-[11px] font-semibold py-1 px-2 rounded-md transition-colors duration-200',
                                          isChildActive
                                            ? 'text-warm-accent bg-warm-bg'
                                            : 'text-warm-dim hover:text-warm-fg hover:bg-warm-border-warm/40'
                                        )}
                                        aria-current={isChildActive ? 'page' : undefined}
                                      >
                                        {child.label}
                                      </NavLink>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </nav>
                  </>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer – branch selector & user menu */}
        <footer className="mt-auto p-4 border-t border-warm-border-warm flex flex-col gap-3">
          {/* Branch selector */}
          <div className={clsx('flex items-center gap-2 text-xs', !isExpandedView && 'justify-center')}>
            <span className="w-2 h-2 rounded-full bg-warm-success flex-shrink-0" title="online"></span>
            <GitBranch className="text-warm-accent flex-shrink-0" size={16} />
            {isExpandedView && (
              <div className="flex-1 flex justify-between items-center min-w-0">
                <span className="truncate text-warm-fg font-semibold">Main Store</span>
                <button className="text-warm-accent hover:text-warm-accent-light hover:underline font-bold text-[10px] uppercase tracking-wider" onClick={() => {/* placeholder */}}>
                  Switch
                </button>
              </div>
            )}
          </div>

          {/* User profile & Logout */}
          <div className={clsx('flex items-center gap-2 border-t border-warm-border/50 pt-3', !isExpandedView && 'flex-col justify-center')}>
            <div className="avatar flex items-center justify-center rounded-full bg-warm-accent text-white font-bold text-xs w-7 h-7 flex-shrink-0">
              {userInitial}
            </div>
            {isExpandedView ? (
              <div className="flex-1 min-w-0 flex flex-col">
                <span className="truncate text-warm-fg text-xs font-bold leading-tight">{userName}</span>
                <span className="truncate text-[10px] text-warm-muted">Store Manager</span>
              </div>
            ) : null}
            
            <button
              onClick={signOut}
              className={clsx(
                'text-warm-danger hover:bg-warm-danger/10 transition-colors rounded-lg flex items-center justify-center flex-shrink-0',
                !isExpandedView ? 'p-1 mt-1' : 'p-1.5'
              )}
              title="Logout Session"
            >
              <LogOut size={16} />
            </button>
          </div>
        </footer>
      </aside>
    </>
  );
};

export default SidebarNew;
