import { storeDate, sumDayExpenses, type Expense } from './dashboardSnapshotState';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Banknote, Boxes, PackageMinus, PackageX, ShoppingBag } from 'lucide-react';
import { api } from '../../lib/api';
import { dashboardQueryKeys } from '../../lib/queryKeys';
import { ADMIN_ROUTE_PATHS } from '../../app/routePaths';
import { PRICING_REFETCH_INTERVAL_MS, PRICING_STALE_AFTER_MS } from './needsAttentionState';

type QueryStatus = 'pending' | 'error' | 'success';
interface Props {
  storeId?: string;
  sales?: number | null;
  salesStatus: QueryStatus;
  expenses?: readonly Expense[];
  expensesStatus: QueryStatus;
  onRetrySales: () => void;
  onRetryExpenses: () => void;
}

export function DashboardSnapshot({ storeId, sales, salesStatus, expenses, expensesStatus,
  onRetrySales, onRetryExpenses }: Props) {
  const { i18n } = useTranslation();
  const bn = i18n.language?.startsWith('bn');
  const label = (en: string, বাংলা: string) => bn ? বাংলা : en;
  const inventoryQueryKey = storeId
    ? dashboardQueryKeys.pricingInventory(storeId)
    : ['pricingInventory', 'disabled'] as const;
  const inventory = useQuery({
    queryKey: inventoryQueryKey,
    queryFn: () => {
      if (!storeId) throw new Error('Store ID is required to load inventory');
      return api.inventory.listForPricing(storeId);
    },
    enabled: !!storeId,
    staleTime: PRICING_STALE_AFTER_MS,
    refetchInterval: PRICING_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
  const rows = inventory.data;
  const todayExpenses = expensesStatus === 'success' && expenses
    ? sumDayExpenses(expenses, storeDate()) : null;
  const cards = [
    { title: label('Today Sales', 'আজকের বিক্রি'), value: salesStatus === 'success' && sales != null ? sales : null, currency: true,
      status: salesStatus, icon: ShoppingBag, retry: onRetrySales },
    { title: label('Today Expenses', 'আজকের খরচ'), value: todayExpenses, currency: true,
      status: expensesStatus, icon: Banknote, retry: onRetryExpenses, href: `${ADMIN_ROUTE_PATHS.finance}?tab=expenses` },
    { title: label('Total SKUs', 'মোট পণ্য'), value: rows?.length, status: inventory.status,
      icon: Boxes, retry: () => inventory.refetch(), href: ADMIN_ROUTE_PATHS.inventory },
    { title: label('Low On-hand Stock', 'হাতে থাকা কম স্টক'), value: rows?.filter(r => r.reorder_status === 'LOW').length,
      status: inventory.status, icon: PackageMinus, retry: () => inventory.refetch(), href: ADMIN_ROUTE_PATHS.inventory },
    { title: label('No On-hand Stock', 'হাতে স্টক নেই'), value: rows?.filter(r => r.reorder_status === 'OUT').length,
      status: inventory.status, icon: PackageX, retry: () => inventory.refetch(), href: ADMIN_ROUTE_PATHS.inventory },
  ];
  return (
    <section aria-label={label('Store snapshot', 'দোকানের সংক্ষিপ্ত চিত্র')} className="mb-8">
      <h2 className="mb-3 text-sm font-semibold text-warm-muted">{label('Store snapshot', 'দোকানের সংক্ষিপ্ত চিত্র')}</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map(({ title, value, currency, status, icon: Icon, retry, href }) => (
          <section key={title} aria-label={title} className="rounded-xl border border-warm-border bg-warm-surface p-4 shadow-sm">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-medium text-warm-muted">{title}</h3>
              <Icon size={18} className="text-warm-accent" aria-hidden="true" />
            </div>
            {status === 'pending' ? (
              <p className="text-sm text-warm-muted">{label('Loading', 'লোড হচ্ছে')}</p>
            ) : status === 'error' || value == null ? (
              <div>
                <p className="text-sm text-warm-muted">{label('Unavailable', 'তথ্য পাওয়া যাচ্ছে না')}</p>
                <button type="button" onClick={() => retry()} className="mt-2 text-sm font-semibold text-[var(--color-link-text)] hover:underline">
                  {label('Retry', 'আবার চেষ্টা করুন')}
                </button>
              </div>
            ) : (
              <p className="font-display text-2xl font-semibold text-warm-fg">
                {typeof value === 'number'
                  ? currency
                    ? `৳${value.toLocaleString(bn ? 'bn-BD' : 'en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                    : value.toLocaleString(bn ? 'bn-BD' : 'en-BD')
                  : value}
              </p>
            )}
            {href && <Link to={href} className="mt-2 inline-block text-xs font-semibold text-[var(--color-link-text)] hover:underline">
              {label('View details', 'বিস্তারিত দেখুন')}
            </Link>}
          </section>
        ))}
      </div>
    </section>
  );
}
