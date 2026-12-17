import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DELIVERY_POLICY } from '../lib/deliveryData';
import { getDictionary } from '../lib/i18n/dictionaries';
import { DeliveryTable, HomeDeliveryFaq } from './DeliveryFacts';

describe('Storefront delivery answers', () => {
  it.each([
    ['en', '৳500', '৳40', 'Free delivery', '12:30 AM', '1947', 'bKash'],
    ['bn', '৳৫০০', '৳৪০', 'ফ্রি ডেলিভারি', '১২টা ৩০ মিনিট', '১৯৪৭', 'বিকাশ'],
  ] as const)('keeps the %s introduction, FAQ and delivery table consistent', (locale, threshold, fee, free, closing, year, payment) => {
    render(<><HomeDeliveryFaq locale={locale} /><DeliveryTable locale={locale} /></>);
    const faq = screen.getByRole('region', { name: locale === 'bn' ? 'সাধারণ প্রশ্ন ও উত্তর' : 'Frequently asked questions' });
    expect(within(faq).getAllByRole('heading', { level: 3 })).toHaveLength(6);
    expect(faq).toHaveTextContent(year);
    const table = screen.getByRole('table');
    expect(table).toHaveAccessibleName();
    expect(within(table).getAllByRole('rowheader')).toHaveLength(9);
    for (const fact of [threshold, fee]) {
      expect(getDictionary(locale).campaign.subtitle).toContain(fact);
    }
    for (const fact of [threshold, fee, closing, payment]) {
      expect(faq).toHaveTextContent(fact);
      expect(table).toHaveTextContent(fact);
    }
    const tiers = within(table).getAllByRole('row').filter(row => row.textContent?.includes(threshold));
    expect(tiers).toHaveLength(2);
    expect(tiers[0]).toHaveTextContent(free);
    expect(tiers[1]).toHaveTextContent(fee);
    for (const tier of tiers) {
      expect(tier).toHaveTextContent(locale === 'bn' ? 'স্ট্যান্ডার্ড জোনে' : 'standard zone');
    }
    expect(faq).toHaveTextContent(DELIVERY_POLICY.extendedDeliveryCopy[locale]);
    expect(table).toHaveTextContent(DELIVERY_POLICY.extendedDeliveryCopy[locale]);
  });
});
