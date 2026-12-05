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

  it('defers tea artwork and rotates only after six seconds in view', () => {
    mount();
    expect(document.querySelector('img')).toBeNull();
    enterViewport(0.1);
    act(() => vi.advanceTimersByTime(6000));
    expect(screen.getByRole('heading', { name: 'Groceries' })).toBeInTheDocument();
    enterViewport();
    act(() => vi.advanceTimersByTime(5999));
    expect(screen.getByRole('heading', { name: 'Groceries' })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole('heading', { name: 'Tea time favourites' })).toBeInTheDocument();
    expect(document.querySelector('img')).toHaveAttribute('fetchpriority', 'low');
    expect(screen.queryByRole('heading', { name: 'Groceries' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Shop tea & coffee' })).toHaveAttribute('href', '/category/tea-and-coffee');
  });

  it('stops on manual selection and explicitly resumes', () => {
    mount();
    enterViewport();
    fireEvent.click(screen.getByRole('button', { name: 'Show Tea time favourites' }));
    act(() => vi.advanceTimersByTime(12000));
    expect(screen.getByRole('heading', { name: 'Tea time favourites' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => vi.advanceTimersByTime(6000));
    expect(screen.getByRole('heading', { name: 'Groceries' })).toBeInTheDocument();
  });

  it('stops rotation when search receives focus', () => {
    mount();
    enterViewport();
    fireEvent.focus(screen.getByRole('textbox', { name: 'Search groceries' }));
    act(() => vi.advanceTimersByTime(12000));
    expect(screen.getByRole('heading', { name: 'Groceries' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });

  it('supports manual navigation without autoplay and localizes Bengali routes', () => {
    auto = false;
    mount(true, 'bn');
    enterViewport();
    act(() => vi.advanceTimersByTime(12000));
    expect(screen.getByRole('heading', { name: 'Groceries' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'চালু করুন' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'দেখুন: চায়ের সময়' }));
    expect(screen.getByRole('link', { name: 'বাজার করুন' })).toHaveAttribute('href', '/bn/category/tea-and-coffee');
  });

  it('pauses while hovered or outside the viewport', () => {
    mount();
    enterViewport();
    const carousel = screen.getByRole('group', { name: 'Featured campaigns' });
    fireEvent.mouseEnter(carousel);
    act(() => vi.advanceTimersByTime(12000));
    expect(screen.getByRole('heading', { name: 'Groceries' })).toBeInTheDocument();
    fireEvent.mouseLeave(carousel);
    enterViewport(0);
    act(() => vi.advanceTimersByTime(12000));
    expect(screen.getByRole('heading', { name: 'Groceries' })).toBeInTheDocument();
  });
});
