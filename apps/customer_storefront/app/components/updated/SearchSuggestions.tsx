'use client';

import Link from 'next/link';
import { withLocale, type Locale } from '../../lib/i18n/config';
import { catalogueQuery } from '../../lib/departments';
import React, { useEffect, useRef, useState } from 'react';
import { Fire } from '@phosphor-icons/react/dist/csr/Fire';
import { Clock } from '@phosphor-icons/react/dist/csr/Clock';

interface Suggestion { name: string; bengaliName?: string; productPath: string }

interface SearchSuggestionsProps {
  locale?: Locale;
  query: string;
  recentSearches: string[];
  popularSearches: readonly string[];
  onSelect: (term: string) => void;
  onClose: () => void;
}

export function SearchSuggestions({
  locale = 'en',
  query,
  recentSearches,
  popularSearches,
  onSelect,
  onClose
}: SearchSuggestionsProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const term = catalogueQuery(query);
  const [result, setResult] = useState<{ term: string; products: Suggestion[] } | null>(null);
  useEffect(() => {
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch('/api/products?limit=5&q=' + encodeURIComponent(term), { signal: controller.signal });
        if (!response.ok) return;
        const data: { products: Suggestion[] } = await response.json();
        if (!controller.signal.aborted) setResult({ term, products: data.products.filter(item => item.productPath?.startsWith('/product/')) });
      } catch {
        // Recent searches remain available offline.
      }
    }, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [term]);

  const filteredRecent = query 
    ? recentSearches.filter(term => 
        term.toLowerCase().includes(query.toLowerCase())
      )
    : recentSearches;
    
  const filteredPopular = query 
    ? popularSearches.filter(term => 
        term.toLowerCase().includes(query.toLowerCase())
      )
    : popularSearches;

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [onClose]);

  return (
    <div 
      ref={containerRef}
      role="region"
      aria-label="Search suggestions"
      className="absolute left-0 right-0 top-full z-50 mt-1 max-h-[60dvh] overflow-y-auto rounded-[20px] border border-warm-border bg-warm-surface text-warm-fg shadow-warm-panel"
    >
      {result?.term === term && result.products.map(product => (
        <Link key={product.productPath} href={withLocale(product.productPath, locale)} prefetch={false} onClick={onClose}
          className="block min-h-11 w-full px-4 py-3 text-left text-sm font-semibold hover:bg-warm-image-well">
          {locale === 'bn' ? product.bengaliName || product.name : product.name}
        </Link>
      ))}
      {query && (
        <div className="p-3 border-b border-warm-border-light">
          <button
            onClick={() => onSelect(query)}
            className="min-h-11 w-full rounded-warm-control px-3 py-2 text-left text-sm font-medium text-warm-fg hover:bg-warm-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
          >
            {locale === 'bn' ? `“${query}” খুঁজুন` : `Search for “${query}”`}
          </button>
        </div>
      )}
      
      {filteredRecent.length > 0 && (
        <div className="p-3 border-b border-warm-border-light">
          <div className="text-xs font-semibold text-warm-muted mb-2">{locale === 'bn' ? 'সাম্প্রতিক অনুসন্ধান' : 'Recent Searches'}</div>
          <div className="space-y-1">
            {filteredRecent.map((term, index) => (
              <button
                key={index}
                onClick={() => onSelect(term)}
                className="flex min-h-11 w-full items-center gap-2 rounded-warm-control px-3 py-2 text-left text-sm text-warm-fg hover:bg-warm-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
              >
                <Clock weight="bold" size={14} aria-hidden="true" />
                {term}
              </button>
            ))}
          </div>
        </div>
      )}
      
      <div className="p-3">
        <div className="text-xs font-semibold text-warm-muted mb-2">
          {locale === 'bn' ? 'জনপ্রিয় অনুসন্ধান' : 'Popular Searches'}
        </div>
        <div className="space-y-1">
          {filteredPopular.map((term) => (
            <button
              key={term}
              onClick={() => onSelect(term)}
              className="flex min-h-11 w-full items-center gap-2 rounded-warm-control px-3 py-2 text-left text-sm text-warm-fg hover:bg-warm-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-focus-ring"
            >
              <Fire weight="fill" size={14} aria-hidden="true" />
              {term}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
