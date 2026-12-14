import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CampaignHeroCarousel } from './CampaignHeroCarousel';

let auto = true;
let intersection: IntersectionObserverCallback;
function mount(enabled = true, locale: 'en' | 'bn' = 'en', searchFocused = false) {
  return render(
    <CampaignHeroCarousel enabled={enabled} locale={locale} searchFocused={searchFocused}>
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

  it('defers evening artwork and rotates only after seven seconds in view', () => {
    mount();
    expect(document.querySelector('[data-active]')?.getAttribute('data-rotated')).toBe('false');
    expect(document.querySelector('[data-active] > div:first-child img')).toHaveAttribute('src', '/images/hero-everyday-800.webp');
    expect(document.querySelector('[data-active] > div:nth-child(2) img')).toBeNull();
    enterViewport(0.1);
    act(() => vi.advanceTimersByTime(7000));
    expect(screen.getByRole('heading', { name: 'A well-stocked home starts here.' })).toBeInTheDocument();
    enterViewport();
    act(() => vi.advanceTimersByTime(6999));
    expect(screen.getByRole('heading', { name: 'A well-stocked home starts here.' })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole('heading', { name: 'Your evening. Delivered.' })).toBeInTheDocument();
    expect(document.querySelector('[data-active] > div:nth-child(2) img')).toHaveAttribute('src', '/images/hero-evening-800.webp');
    expect(screen.queryByRole('heading', { name: 'A well-stocked home starts here.' })).not.toBeInTheDocument();
    const eveningCta = screen.getByRole('link', { name: 'Explore groceries' });
    expect(eveningCta).toHaveAttribute('href', '/category');
    expect(eveningCta).toHaveAttribute('data-cro', 'hero-primary-cta');
    expect(eveningCta).toHaveAttribute('data-cro-slide', 'evening');
    expect(screen.getByRole('link', { name: 'Check delivery area' })).toHaveAttribute('data-cro-slide', 'evening');
  });

  it('suspends rotation while the stationary search is focused', () => {
    const view = mount(true, 'en', true);
    enterViewport();
    act(() => vi.advanceTimersByTime(14000));
    expect(screen.getByRole('heading', { name: 'A well-stocked home starts here.' })).toBeInTheDocument();
    view.rerender(<CampaignHeroCarousel enabled locale="en" searchFocused={false}>{null}</CampaignHeroCarousel>);
    act(() => vi.advanceTimersByTime(7000));
    expect(screen.getByRole('heading', { name: 'Your evening. Delivered.' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('stops on manual selection and explicitly resumes', () => {
    mount();
    enterViewport();
    fireEvent.click(screen.getByRole('button', { name: 'Show Evening delivery' }));
    act(() => vi.advanceTimersByTime(17000));
    expect(screen.getByRole('heading', { name: 'Your evening. Delivered.' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => vi.advanceTimersByTime(7000));
    expect(screen.getByRole('heading', { name: 'A well-stocked home starts here.' })).toBeInTheDocument();
  });

  it('stops rotation when shopping action receives focus', () => {
    mount();
    enterViewport();
    fireEvent.focus(screen.getByRole('link', { name: 'Shop groceries' }));
    act(() => vi.advanceTimersByTime(17000));
    expect(screen.getByRole('heading', { name: 'A well-stocked home starts here.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });

  it('pauses on rotation-control keyboard focus and resumes only after activation', () => {
    mount();
    enterViewport();
    fireEvent.focus(screen.getByRole('button', { name: 'Pause' }));
    act(() => vi.advanceTimersByTime(14000));
    expect(screen.getByRole('heading', { name: 'A well-stocked home starts here.' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    act(() => vi.advanceTimersByTime(7000));
    expect(screen.getByRole('heading', { name: 'Your evening. Delivered.' })).toBeInTheDocument();
  });

  it('does not accidentally resume when pointer focus precedes a pause click', () => {
    mount();
    enterViewport();
    const rotation = screen.getByRole('button', { name: 'Pause' });
    fireEvent.pointerDown(rotation);
    fireEvent.focus(rotation);
    fireEvent.click(rotation);
    act(() => vi.advanceTimersByTime(14000));
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'A well-stocked home starts here.' })).toBeInTheDocument();
  });

  it('supports horizontal swipe without advancing on vertical scrolling', () => {
    mount();
    const track = document.querySelector('[data-active]')!;
    const viewport = track.parentElement!;
    fireEvent.touchStart(viewport, { touches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchEnd(viewport, { changedTouches: [{ clientX: 90, clientY: 20 }] });
    expect(track).toHaveAttribute('data-active', '0');
    fireEvent.touchStart(viewport, { touches: [{ clientX: 150, clientY: 100 }] });
    fireEvent.touchEnd(viewport, { changedTouches: [{ clientX: 40, clientY: 105 }] });
    expect(track).toHaveAttribute('data-active', '1');
  });

  it('supports manual navigation without autoplay and localizes Bengali routes', () => {
    auto = false;
    mount(true, 'bn');
    enterViewport();
    act(() => vi.advanceTimersByTime(17000));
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
    act(() => vi.advanceTimersByTime(17000));
    expect(screen.getByRole('heading', { name: 'A well-stocked home starts here.' })).toBeInTheDocument();
    fireEvent.mouseLeave(carousel);
    enterViewport(0);
    act(() => vi.advanceTimersByTime(17000));
    expect(screen.getByRole('heading', { name: 'A well-stocked home starts here.' })).toBeInTheDocument();
  });
});
