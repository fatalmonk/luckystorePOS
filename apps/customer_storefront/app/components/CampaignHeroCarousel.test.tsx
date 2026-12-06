import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CampaignHeroCarousel } from './CampaignHeroCarousel';

let auto = true;
let intersection: IntersectionObserverCallback;
function mount(enabled = true, locale: 'en' | 'bn' = 'en') {
  return render(
    <CampaignHeroCarousel enabled={enabled} locale={locale}>
      <div><h1>Groceries</h1><input aria-label="Search groceries" /></div>
    </CampaignHeroCarousel>
  );
}

function enterViewport(ratio = 1) {
  act(() => intersection([{ isIntersecting: ratio > 0, intersectionRatio: ratio } as IntersectionObserverEntry], {} as IntersectionObserver));
}

describe('CampaignHeroCarousel', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    auto = true;
    vi.stubGlobal('matchMedia', vi.fn(() => ({
      matches: auto, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    })));
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: IntersectionObserverCallback) { intersection = callback; }
      observe() {}
      disconnect() {}
    });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('preserves the original hero when disabled', () => {
    mount(false);
    expect(screen.getByRole('heading', { name: 'Groceries' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
  });

  it('defers evening artwork and rotates only after two seconds in view', () => {
    mount();
    expect(document.querySelector('[data-active]')?.getAttribute('data-rotated')).toBe('false');
    expect(document.querySelectorAll('[data-active] > div:nth-child(2) svg')).toHaveLength(0);
    enterViewport(0.1);
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole('heading', { name: 'A well-stocked home starts here.' })).toBeInTheDocument();
    enterViewport();
    act(() => vi.advanceTimersByTime(1999));
    expect(screen.getByRole('heading', { name: 'A well-stocked home starts here.' })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole('heading', { name: 'Your evening. Delivered.' })).toBeInTheDocument();
    expect(document.querySelectorAll('[data-active] > div:nth-child(2) svg')).toHaveLength(4);
    expect(screen.queryByRole('heading', { name: 'A well-stocked home starts here.' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore groceries' })).toHaveAttribute('href', '/category');
  });

  it('stops on manual selection and explicitly resumes', () => {
    mount();
    enterViewport();
    fireEvent.click(screen.getByRole('button', { name: 'Show Evening delivery' }));
    act(() => vi.advanceTimersByTime(12000));
    expect(screen.getByRole('heading', { name: 'Your evening. Delivered.' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByRole('heading', { name: 'A well-stocked home starts here.' })).toBeInTheDocument();
  });

  it('stops rotation when shopping action receives focus', () => {
    mount();
    enterViewport();
    fireEvent.focus(screen.getByRole('link', { name: 'Shop groceries' }));
    act(() => vi.advanceTimersByTime(12000));
    expect(screen.getByRole('heading', { name: 'A well-stocked home starts here.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });

  it('supports manual navigation without autoplay and localizes Bengali routes', () => {
    auto = false;
    mount(true, 'bn');
    enterViewport();
    act(() => vi.advanceTimersByTime(12000));
    expect(screen.getByRole('heading', { name: 'ঘরের নিত্যদিনের বাজার শুরু হোক এখানেই।' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'চালু করুন' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'দেখুন: সন্ধ্যার বাজার' }));
    expect(screen.getByRole('link', { name: 'বাজার করুন' })).toHaveAttribute('href', '/bn/category');
  });

  it('pauses while hovered or outside the viewport', () => {
    mount();
    enterViewport();
    const carousel = screen.getByRole('group', { name: 'Featured campaigns' });
    fireEvent.mouseEnter(carousel);
    act(() => vi.advanceTimersByTime(12000));
    expect(screen.getByRole('heading', { name: 'A well-stocked home starts here.' })).toBeInTheDocument();
    fireEvent.mouseLeave(carousel);
    enterViewport(0);
    act(() => vi.advanceTimersByTime(12000));
    expect(screen.getByRole('heading', { name: 'A well-stocked home starts here.' })).toBeInTheDocument();
  });
});
