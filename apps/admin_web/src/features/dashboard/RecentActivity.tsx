import { Clock, ShoppingCart, UserPlus, AlertCircle, TrendingUp, Package } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { formatDistanceToNow, isValid } from 'date-fns';
import { bn as bnLocale } from 'date-fns/locale';

export interface ActivityItem {
  id: string;
  type: 'sale' | 'customer' | 'stock' | 'alert' | 'expense';
  title: string;
  description?: string;
  timestamp: Date;
  amount?: string;
}

export interface ActivitySourceLink {
  to: string;
  label: string;
}

interface RecentActivityProps {
  activities?: ActivityItem[];
  isLoading?: boolean;
  /** True only when every relevant activity source failed. */
  isError?: boolean;
  /** True when some (not all) activity sources failed. */
  isPartial?: boolean;
  /** Accurately labelled links to the existing routes behind each source. */
  sourceLinks?: ActivitySourceLink[];
}

const iconMap = {
  sale: { icon: ShoppingCart, color: 'text-warm-success bg-warm-success/10' },
  customer: { icon: UserPlus, color: 'text-warm-fg bg-warm-accent/20' },
  stock: { icon: Package, color: 'text-warm-fg bg-primary-subtle' },
  alert: { icon: AlertCircle, color: 'text-warm-danger bg-warm-danger/10' },
  expense: { icon: TrendingUp, color: 'text-warm-warning bg-warm-warning/10' },
};

export function RecentActivity({
  activities = [],
  isLoading = false,
  isError = false,
  isPartial = false,
  sourceLinks = [],
}: RecentActivityProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith('bn') ? bnLocale : undefined;

  return (
    <section
      className="bg-warm-surface border border-warm-border rounded-xl shadow-sm"
      aria-label={t('dashboard.recentActivity')}
    >
      <div className="px-6 py-4 border-b border-warm-border">
        <h3 className="text-lg font-semibold text-warm-fg font-display">
          {t('dashboard.recentActivity')}
        </h3>
      </div>

      <div className="divide-y divide-warm-border">
        {isLoading ? (
          <div className="px-6 py-6 text-center text-sm text-warm-muted" aria-busy="true">
            {t('common.loading')}
          </div>
        ) : isError ? (
          <div className="px-6 py-6 text-center text-sm text-warm-muted">
            {t('dashboard.recentActivityUnavailable')}
          </div>
        ) : activities.length === 0 ? (
          <div className="px-6 py-6 text-center text-sm text-warm-muted">
            {isPartial
              ? t('dashboard.recentActivityPartialEmpty')
              : t('dashboard.noActivity')}
          </div>
        ) : (
          <>
          {activities.map((activity) => {
            const { icon: Icon, color } = iconMap[activity.type];
            const timeLabel = isValid(activity.timestamp)
              ? formatDistanceToNow(activity.timestamp, { addSuffix: true, locale })
              : null;
            return (
              <div key={activity.id} className="px-6 py-4 flex items-start gap-3 hover:bg-warm-bg/50 transition-colors">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${color}`}>
                  <Icon size={18} aria-hidden="true" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-warm-fg truncate">{activity.title}</p>
                    {activity.amount && (
                      <span className="text-sm font-semibold text-warm-success flex-shrink-0">{activity.amount}</span>
                    )}
                  </div>

                  {activity.description && (
                    <p className="text-xs text-warm-muted mt-0.5 truncate">{activity.description}</p>
                  )}

                  {timeLabel && (
                    <div className="flex items-center gap-1 mt-1 text-xs text-warm-dim">
                      <Clock size={12} aria-hidden="true" />
                      <span>{timeLabel}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {isPartial && (
            <div className="px-6 py-3 text-center text-xs text-warm-muted" role="status">
              {t('dashboard.recentActivityPartial')}
            </div>
          )}
          </>
        )}
      </div>

      {!isLoading && !isError && sourceLinks.length > 0 && (
        <div className="px-6 py-3 border-t border-warm-border flex flex-wrap gap-x-5 gap-y-1">
          {sourceLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--color-link-text)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-md"
            >
              {link.label}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
