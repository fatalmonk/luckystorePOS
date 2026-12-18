import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RecentActivity } from './RecentActivity';

vi.mock('react-i18next', async () => {
  const en = (await import('../../lib/i18n/locales/en/translation.json')).default;
  return {
    useTranslation: () => ({
      i18n: { language: 'en' },
      t: (key: string, options?: Record<string, unknown>) => {
        const template = key
          .split('.')
          .reduce<unknown>(
            (current, part) =>
              typeof current === 'object' && current !== null
                ? (current as Record<string, unknown>)[part]
                : undefined,
            en,
          );
        if (typeof template !== 'string') return key;
        return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
          String(options?.[name] ?? ''),
        );
      },
    }),
  };
});

describe('RecentActivity', () => {
  afterEach(() => cleanup());

  it('renders a truthful empty state with no fabricated defaults or dead View All button', () => {
    render(
      <MemoryRouter>
        <RecentActivity />
      </MemoryRouter>,
    );

    expect(screen.getByText('No recent activity recorded yet.')).toBeInTheDocument();
    expect(screen.queryByText(/John Doe/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/SKU-123/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/ABC Store/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /view all/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /view all/i })).not.toBeInTheDocument();
  });

  it('renders an unavailable state when activity data fails to load', () => {
    render(
      <MemoryRouter>
        <RecentActivity isError />
      </MemoryRouter>,
    );

    expect(screen.getByText('Recent activity is unavailable.')).toBeInTheDocument();
    expect(screen.queryByText('No recent activity recorded yet.')).not.toBeInTheDocument();
  });

  it('renders real activities and a wired View All link when provided', () => {
    render(
      <MemoryRouter>
        <RecentActivity
          activities={[
            {
              id: 'order-1',
              type: 'sale',
              title: 'Delivery order ORD-101',
              description: 'Amina Begum',
              timestamp: new Date(Date.now() - 10 * 60 * 1000),
              amount: '৳450',
            },
          ]}
          viewAllTo="/finance?tab=daybook"
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('Delivery order ORD-101')).toBeInTheDocument();
    expect(screen.getByText('Amina Begum')).toBeInTheDocument();
    expect(screen.getByText('৳450')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View all activity' })).toHaveAttribute(
      'href',
      '/finance?tab=daybook',
    );
  });
});
