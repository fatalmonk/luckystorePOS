import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  ShoppingBag,
  Tag,
} from 'lucide-react';
import { formatDistanceToNow, isValid, parseISO } from 'date-fns';
import { bn as bnLocale } from 'date-fns/locale';
import { useAuth } from '../../lib/AuthContext';
import { api } from '../../lib/api';
import { deliveryOrderQueryKeys, dashboardQueryKeys } from '../../lib/queryKeys';
import type { PendingDeliverySummary } from '../../lib/api/domains/dashboard';
import type { InventoryItem } from '@/types/inventory';
import { formatCurrency } from '../../lib/format';
import { pendingDeliveryQueueHref } from '../deliveryOrders/queueParams';
import { belowCostInventoryHref } from '../inventory/inventoryFilterParams';
import { ADMIN_ROUTE_PATHS } from '../../app/routePaths';
import { assessPricingCoverage } from './pricingSignals';
import {
  isSnapshotStale,
  isSnapshotStaleFor,
  PRICING_REFETCH_INTERVAL_MS,
  PRICING_STALE_AFTER_MS,
  REFETCH_INTERVAL_MS,
  STALE_AFTER_MS,
} from './needsAttentionState';

const cardClass =
  'mb-6 rounded-xl border border-warm-border-warm bg-warm-surface p-6 shadow-sm';
const headingClass =
  'flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-warm-muted';
const signalTitleClass = 'flex items-center gap-2 text-sm font-bold text-warm-fg';
const actionButtonClass =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-warm-border-warm px-3 text-xs font-bold text-warm-fg hover:bg-warm-bg focus:outline-none focus-visible:ring-2 focus-visible:ring-warm-accent';
const primaryLinkClass =
  'inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-lg bg-warm-accent px-4 text-sm font-bold text-white hover:bg-warm-accent/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-warm-accent focus-visible:ring-offset-2';
const secondaryLinkClass =
  'inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-lg border border-warm-border-warm px-3 text-xs font-bold text-warm-fg hover:bg-warm-bg focus:outline-none focus-visible:ring-2 focus-visible:ring-warm-accent';
const whyClass = 'mt-1 text-xs font-semibold text-warm-muted';

const MAX_BELOW_COST_ROWS = 3;

function ageLabel(
  iso: string | null | undefined,
  language: string | undefined,
  translate: (key: string, options?: Record<string, unknown>) => string,
  key: string,
  options: { addSuffix?: boolean } = {},
): string | null {
  if (!iso) return null;
  const date = parseISO(iso);
  if (!isValid(date)) return null;
  const age = formatDistanceToNow(date, {
    addSuffix: options.addSuffix,
    locale: language?.startsWith('bn') ? bnLocale : undefined,
  });
  return translate(key, { age });
}

function RetryButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} className={`${actionButtonClass} mt-3`}>
      <RefreshCw size={14} aria-hidden="true" />
      {label}
    </button>
  );
}

/**
 * First operational block on the admin homepage: the checks that need a
 * decision right now. Two independent, store-scoped signals:
 *  - pending delivery orders (exact status queue)
 *  - items whose recorded sale price is below a usable recorded cost
 *
 * Each signal owns its loading, stale, unavailable and verified-empty states so
 * an unavailable source or missing pricing coverage never looks like a zero or
 * an all-clear.
 */
export function NeedsAttention() {
  const { t, i18n } = useTranslation();
  const { storeId } = useAuth();
  const canView = Boolean(storeId);

  const summaryQuery = useQuery<PendingDeliverySummary>({
    queryKey: deliveryOrderQueryKeys.pendingSummary(storeId),
    queryFn: () => api.dashboard.getPendingDeliverySummary(storeId),
    // Access rule matches the existing delivery page: only read once an
    // authorised store is resolved for the signed-in user.
    enabled: canView,
    staleTime: STALE_AFTER_MS,
    refetchInterval: REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });

  const pricingQuery = useQuery<InventoryItem[]>({
    queryKey: dashboardQueryKeys.pricingInventory(storeId),
    queryFn: () => api.inventory.list(storeId) as Promise<InventoryItem[]>,
    enabled: canView,
    staleTime: PRICING_REFETCH_INTERVAL_MS,
    refetchInterval: PRICING_REFETCH_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });

  if (!canView) return null;

  const summary = summaryQuery.data;
  const hasSummary = summary !== undefined && summary !== null;
  const staleSnapshot =
    hasSummary && (summaryQuery.isError || isSnapshotStale(summaryQuery.dataUpdatedAt));

  const hasPricing = pricingQuery.data !== undefined && pricingQuery.data !== null;
  const pricingStale =
    hasPricing &&
    (pricingQuery.isError ||
      isSnapshotStaleFor(pricingQuery.dataUpdatedAt, PRICING_STALE_AFTER_MS));
  const assessment = assessPricingCoverage(pricingQuery.data);

  const heading = (
    <div>
      <h2 id="needs-attention-heading" className={headingClass}>
        <span className="flex items-center gap-2">
          <AlertTriangle size={14} className="text-warm-warning" aria-hidden="true" />
          {t('dashboard.needsAttention.title')}
        </span>
      </h2>
      <p className="mt-1 text-sm text-warm-muted">{t('dashboard.needsAttention.subtitle')}</p>
    </div>
  );

  const deliverySignal = (() => {
    const title = (
      <h3 className={signalTitleClass}>
        <ShoppingBag size={15} className="text-warm-accent" aria-hidden="true" />
        {t('dashboard.needsAttention.deliveryTitle')}
      </h3>
    );

    if (!hasSummary && summaryQuery.isLoading) {
      return (
        <div className="min-w-0 rounded-lg border border-warm-border-warm/70 p-4" aria-busy="true">
          {title}
          <div className="mt-3 flex items-center gap-3 text-sm text-warm-muted">
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-warm-border-warm border-t-warm-accent"
              aria-hidden="true"
            />
            {t('dashboard.needsAttention.loading')}
          </div>
        </div>
      );
    }

    if (!hasSummary) {
      return (
        <div className="min-w-0 rounded-lg border border-warm-border-warm/70 p-4">
          {title}
          <div className="mt-3 flex items-start gap-3">
            <AlertTriangle
              size={18}
              className="mt-0.5 flex-shrink-0 text-warm-warning"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-warm-fg break-words">
                {t('dashboard.needsAttention.unavailableTitle')}
              </p>
              <p className="mt-1 text-sm text-warm-muted break-words">
                {t('dashboard.needsAttention.unavailableBody')}
              </p>
              <RetryButton
                onClick={() => summaryQuery.refetch()}
                label={t('dashboard.needsAttention.retry')}
              />
            </div>
          </div>
        </div>
      );
    }

    const countLabel =
      summary.count === 1
        ? t('dashboard.needsAttention.pendingCountOne', { count: summary.count })
        : t('dashboard.needsAttention.pendingCountOther', { count: summary.count });
    const oldest = ageLabel(
      summary.oldestCreatedAt,
      i18n.language,
      t,
      'dashboard.needsAttention.oldestWaiting',
    );

    if (staleSnapshot) {
      return (
        <div className="min-w-0 rounded-lg border border-warm-border-warm/70 p-4">
          {title}
          <p className="mt-3 text-2xl font-semibold text-warm-fg font-display break-words" aria-live="polite">
            {countLabel}
          </p>
          <p className={whyClass}>{t('dashboard.needsAttention.deliveryWhy')}</p>
          {oldest && <p className="mt-1 text-sm text-warm-muted">{oldest}</p>}
          <p className="mt-2 text-sm text-warm-muted">
            {t('dashboard.needsAttention.staleNote')}
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            {summary.count > 0 && (
              <Link to={pendingDeliveryQueueHref()} className={secondaryLinkClass}>
                {t('dashboard.needsAttention.review')}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}
            <button type="button" onClick={() => summaryQuery.refetch()} className={actionButtonClass}>
              <RefreshCw size={14} aria-hidden="true" />
              {t('dashboard.needsAttention.refresh')}
            </button>
          </div>
        </div>
      );
    }

    if (summary.count === 0) {
      return (
        <div className="min-w-0 rounded-lg border border-warm-border-warm/70 p-4">
          {title}
          <div className="mt-3 flex items-start gap-3" aria-live="polite">
            <CheckCircle2
              size={18}
              className="mt-0.5 flex-shrink-0 text-warm-success"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-warm-fg break-words">
                {t('dashboard.needsAttention.emptyTitle')}
              </p>
              <p className="mt-1 text-sm text-warm-muted break-words">
                {t('dashboard.needsAttention.emptyBody')}
              </p>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="min-w-0 rounded-lg border border-warm-border-warm/70 p-4">
        {title}
        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0" aria-live="polite">
            <p className="text-2xl font-semibold text-warm-fg font-display break-words">
              {countLabel}
            </p>
            <p className={whyClass}>{t('dashboard.needsAttention.deliveryWhy')}</p>
            {oldest && <p className="mt-1 text-sm text-warm-muted">{oldest}</p>}
          </div>
          <Link to={pendingDeliveryQueueHref()} className={primaryLinkClass}>
            {t('dashboard.needsAttention.review')}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  })();

  const pricingSignal = (() => {
    const title = (
      <h3 className={signalTitleClass}>
        <Tag size={15} className="text-warm-warning" aria-hidden="true" />
        {t('dashboard.needsAttention.pricingTitle')}
      </h3>
    );

    if (!hasPricing && pricingQuery.isLoading) {
      return (
        <div className="min-w-0 rounded-lg border border-warm-border-warm/70 p-4" aria-busy="true">
          {title}
          <div className="mt-3 flex items-center gap-3 text-sm text-warm-muted">
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-warm-border-warm border-t-warm-accent"
              aria-hidden="true"
            />
            {t('dashboard.needsAttention.pricingLoading')}
          </div>
        </div>
      );
    }

    if (!hasPricing) {
      return (
        <div className="min-w-0 rounded-lg border border-warm-border-warm/70 p-4">
          {title}
          <div className="mt-3 flex items-start gap-3">
            <AlertTriangle
              size={18}
              className="mt-0.5 flex-shrink-0 text-warm-warning"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-warm-fg break-words">
                {t('dashboard.needsAttention.pricingUnavailableTitle')}
              </p>
              <p className="mt-1 text-sm text-warm-muted break-words">
                {t('dashboard.needsAttention.pricingUnavailableBody')}
              </p>
              <RetryButton
                onClick={() => pricingQuery.refetch()}
                label={t('dashboard.needsAttention.retry')}
              />
            </div>
          </div>
        </div>
      );
    }

    if (assessment.total === 0) {
      return (
        <div className="min-w-0 rounded-lg border border-warm-border-warm/70 p-4">
          {title}
          <div className="mt-3 min-w-0">
            <p className="text-sm font-semibold text-warm-fg break-words">
              {t('dashboard.needsAttention.pricingNoItemsTitle')}
            </p>
            <p className="mt-1 text-sm text-warm-muted break-words">
              {t('dashboard.needsAttention.pricingNoItemsBody')}
            </p>
            {pricingStale && (
              <p className="mt-2 text-sm text-warm-muted">
                {t('dashboard.needsAttention.pricingStaleNote')}
              </p>
            )}
            {pricingStale && (
              <RetryButton
                onClick={() => pricingQuery.refetch()}
                label={t('dashboard.needsAttention.refresh')}
              />
            )}
          </div>
        </div>
      );
    }

    if (assessment.known === 0) {
      return (
        <div className="min-w-0 rounded-lg border border-warm-border-warm/70 p-4">
          {title}
          <div className="mt-3 flex items-start gap-3">
            <AlertTriangle
              size={18}
              className="mt-0.5 flex-shrink-0 text-warm-warning"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-warm-fg break-words">
                {t('dashboard.needsAttention.pricingUnknownTitle')}
              </p>
              <p className="mt-1 text-sm text-warm-muted break-words">
                {t('dashboard.needsAttention.pricingUnknownBody')}
              </p>
              <p className="mt-1 text-sm text-warm-muted break-words">
                {t('dashboard.needsAttention.pricingCoveragePartial', {
                  unknown: assessment.unknown,
                  total: assessment.total,
                })}
              </p>
              {pricingStale && (
                <p className="mt-2 text-sm text-warm-muted">
                  {t('dashboard.needsAttention.pricingStaleNote')}
                </p>
              )}
              {pricingStale ? (
                <RetryButton
                  onClick={() => pricingQuery.refetch()}
                  label={t('dashboard.needsAttention.refresh')}
                />
              ) : (
                <Link
                  to={ADMIN_ROUTE_PATHS.inventory}
                  className={`${secondaryLinkClass} mt-3`}
                >
                  {t('dashboard.needsAttention.reviewPricingAll')}
                </Link>
              )}
            </div>
          </div>
        </div>
      );
    }

    if (assessment.belowCost.length > 0) {
      const countLabel =
        assessment.belowCost.length === 1
          ? t('dashboard.needsAttention.belowCostCountOne', {
              count: assessment.belowCost.length,
            })
          : t('dashboard.needsAttention.belowCostCountOther', {
              count: assessment.belowCost.length,
            });
      const visible = assessment.belowCost.slice(0, MAX_BELOW_COST_ROWS);
      const moreCount = assessment.belowCost.length - visible.length;

      return (
        <div className="min-w-0 rounded-lg border border-warm-border-warm/70 p-4">
          {title}
          <div className="mt-3 min-w-0" aria-live="polite">
            <p className="text-2xl font-semibold text-warm-fg font-display break-words">
              {countLabel}
            </p>
            <p className={whyClass}>{t('dashboard.needsAttention.pricingWhy')}</p>
            {assessment.unknown > 0 && (
              <p className="mt-2 text-xs text-warm-muted break-words">
                {t('dashboard.needsAttention.pricingCoveragePartial', {
                  unknown: assessment.unknown,
                  total: assessment.total,
                })}
              </p>
            )}
            <ul className="mt-3 space-y-2">
              {visible.map((item) => {
                const updated = ageLabel(
                  item.last_updated,
                  i18n.language,
                  t,
                  'dashboard.needsAttention.pricingUpdated',
                  { addSuffix: true },
                );
                return (
                  <li
                    key={item.id}
                    className="min-w-0 rounded-lg border border-warm-border-warm/60 bg-warm-bg/30 px-3 py-2"
                  >
                    <p className="text-sm font-semibold text-warm-fg break-words">{item.name}</p>
                    <p className="mt-0.5 text-xs text-warm-muted break-words">
                      {t('dashboard.needsAttention.pricingItemDetail', {
                        price: formatCurrency(Number(item.price)),
                        cost: formatCurrency(Number(item.cost)),
                      })}
                    </p>
                    {updated && <p className="mt-0.5 text-xs text-warm-muted">{updated}</p>}
                  </li>
                );
              })}
            </ul>
            {moreCount > 0 && (
              <p className="mt-2 text-xs text-warm-muted">
                {t('dashboard.needsAttention.pricingMore', { count: moreCount })}
              </p>
            )}
            {pricingStale && (
              <p className="mt-2 text-sm text-warm-muted">
                {t('dashboard.needsAttention.pricingStaleNote')}
              </p>
            )}
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <Link
                to={belowCostInventoryHref()}
                className={pricingStale ? secondaryLinkClass : primaryLinkClass}
              >
                {t('dashboard.needsAttention.reviewPricing')}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              {pricingStale && (
                <button
                  type="button"
                  onClick={() => pricingQuery.refetch()}
                  className={actionButtonClass}
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  {t('dashboard.needsAttention.refresh')}
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    // known > 0 and belowCost.length === 0
    if (assessment.unknown > 0 || pricingStale) {
      return (
        <div className="min-w-0 rounded-lg border border-warm-border-warm/70 p-4">
          {title}
          <div className="mt-3 flex items-start gap-3">
            <AlertTriangle
              size={18}
              className="mt-0.5 flex-shrink-0 text-warm-warning"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-warm-fg break-words">
                {t('dashboard.needsAttention.partialNoFlagsTitle', { known: assessment.known })}
              </p>
              <p className="mt-1 text-sm text-warm-muted break-words">
                {t('dashboard.needsAttention.partialNoFlagsBody')}
              </p>
              {assessment.unknown > 0 && (
                <p className="mt-1 text-sm text-warm-muted break-words">
                  {t('dashboard.needsAttention.pricingCoveragePartial', {
                    unknown: assessment.unknown,
                    total: assessment.total,
                  })}
                </p>
              )}
              {pricingStale && (
                <p className="mt-2 text-sm text-warm-muted">
                  {t('dashboard.needsAttention.pricingStaleNote')}
                </p>
              )}
              {pricingStale ? (
                <RetryButton
                  onClick={() => pricingQuery.refetch()}
                  label={t('dashboard.needsAttention.refresh')}
                />
              ) : (
                <Link
                  to={ADMIN_ROUTE_PATHS.inventory}
                  className={`${secondaryLinkClass} mt-3`}
                >
                  {t('dashboard.needsAttention.reviewPricingAll')}
                </Link>
              )}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="min-w-0 rounded-lg border border-warm-border-warm/70 p-4">
        {title}
        <div className="mt-3 flex items-start gap-3" aria-live="polite">
          <CheckCircle2
            size={18}
            className="mt-0.5 flex-shrink-0 text-warm-success"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-warm-fg break-words">
              {t('dashboard.needsAttention.pricingEmptyTitle')}
            </p>
            <p className="mt-1 text-sm text-warm-muted break-words">
              {t('dashboard.needsAttention.pricingEmptyBody', { count: assessment.total })}
            </p>
          </div>
        </div>
      </div>
    );
  })();

  return (
    <section className={cardClass} aria-labelledby="needs-attention-heading">
      {heading}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {deliverySignal}
        {pricingSignal}
      </div>
    </section>
  );
}
