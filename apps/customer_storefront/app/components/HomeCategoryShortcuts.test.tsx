import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HomeCategoryShortcuts } from './HomeCategoryShortcuts';
import { BENGALI_CATEGORY_NAMES, CATEGORY_GROUPS, getCanonicalCategorySlug } from '../lib/types';
import type { CategoryGroup } from '../lib/types';

describe('HomeCategoryShortcuts', () => {
  it('renders English shortcuts whose hrefs resolve to canonical categories', () => {
    render(<HomeCategoryShortcuts locale="en" />);

    const links = screen.getAllByRole('link').filter((a) => a.getAttribute('href')?.startsWith('/category/'));
    expect(links.length).toBeGreaterThan(0);
    expect(links.length).toBeLessThanOrEqual(8);

    for (const link of links) {
      const href = link.getAttribute('href')!;
      const slug = href.replace('/category/', '');
      expect(getCanonicalCategorySlug(slug)).toBe(slug);
      expect(CATEGORY_GROUPS.some((g) => g.slug === slug)).toBe(true);
    }

    expect(screen.getByRole('region', { name: /Shop by Category/i })).toHaveClass('md:hidden');
    expect(screen.getByRole('list')).toHaveClass('items-stretch');
    for (const link of links) {
      expect(link).toHaveClass('h-full', 'w-24');
    }

    expect(screen.getByRole('link', { name: /View All/i })).toHaveAttribute('href', '/category');
    expect(screen.getByRole('link', { name: /View All/i })).toHaveClass('inline-flex', 'min-h-11', 'min-w-11');
  });

  it('localizes hrefs for Bengali and never duplicates a category slug', () => {
    render(<HomeCategoryShortcuts locale="bn" />);

    const links = screen.getAllByRole('link').filter((a) => a.getAttribute('href')?.startsWith('/bn/category/'));
    const slugs = links.map((a) => a.getAttribute('href')!.replace('/bn/category/', ''));
    expect(new Set(slugs).size).toBe(slugs.length);

    for (const slug of slugs) {
      expect(getCanonicalCategorySlug(slug)).toBe(slug);
      expect(screen.getByRole('link', { name: BENGALI_CATEGORY_NAMES[slug] })).toHaveAttribute(
        'href',
        `/bn/category/${slug}`,
      );
    }
    expect(screen.getByRole('link', { name: /সব দেখুন/i })).toHaveAttribute('href', '/bn/category');
    expect(screen.getAllByRole('list')).toHaveLength(1);
    expect(screen.getAllByRole('region')).toHaveLength(1);
  });

  it('collapses duplicate source slugs and skips empty ones', () => {
    const groups: CategoryGroup[] = [
      { slug: 'snacks', label: 'Snacks', emoji: '', subCategories: [] },
      { slug: 'snacks', label: 'Snacks (dup)', emoji: '', subCategories: [] },
      { slug: '', label: 'Empty', emoji: '', subCategories: [] },
      { slug: 'noodles', label: 'Noodles', emoji: '', subCategories: [] },
    ];
    render(<HomeCategoryShortcuts groups={groups} locale="en" />);

    expect(screen.getAllByRole('link')).toHaveLength(3); // 2 shortcuts + View All
    const hrefs = screen.getAllByRole('link').filter((a) => a.getAttribute('href')?.startsWith('/category/'));
    expect(hrefs.map((a) => a.getAttribute('href'))).toEqual(['/category/snacks', '/category/noodles']);
  });

  it('canonicalizes aliased source slugs', () => {
    const groups: CategoryGroup[] = [
      { slug: 'tea-coffee', label: 'Tea', emoji: '', subCategories: [] },
    ];
    render(<HomeCategoryShortcuts groups={groups} locale="en" />);

    expect(screen.getByRole('link', { name: 'Tea' })).toHaveAttribute(
      'href',
      '/category/tea-and-coffee',
    );
  });

  it('renders nothing when no groups resolve', () => {
    const { container } = render(<HomeCategoryShortcuts groups={[]} locale="en" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing when the limit is zero or negative', () => {
    const { container, rerender } = render(<HomeCategoryShortcuts locale="en" limit={0} />);
    expect(container).toBeEmptyDOMElement();

    rerender(<HomeCategoryShortcuts locale="en" limit={-1} />);
    expect(container).toBeEmptyDOMElement();
  });
});
