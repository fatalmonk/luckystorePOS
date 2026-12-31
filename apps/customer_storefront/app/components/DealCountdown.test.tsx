import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DealCountdown } from './DealCountdown';

describe('DealCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-27T10:00:00Z'));
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('renders nothing when no expiry is configured (no fabricated timer)', () => {
    const { container } = render(<DealCountdown locale="en" workerUrl={undefined} />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText(/Loading deal timer/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Deal ended/i)).not.toBeInTheDocument();
  });

  it('shows the ended state for a past expiry instead of a live countdown', () => {
    const { container } = render(
      <DealCountdown initialEndTime="2026-12-20T00:00:00Z" locale="en" workerUrl={undefined} />,
    );
    expect(screen.getByText(/Deal ended/i)).toBeInTheDocument();
    expect(container.querySelector('time')).toBeNull();
  });

  it('renders nothing for a malformed expiry', () => {
    const { container } = render(
      <DealCountdown initialEndTime="not-a-date" locale="en" workerUrl={undefined} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing when the worker returns a malformed expiry', async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ endTime: 'not-a-date' }),
    });
    vi.stubGlobal('fetch', fetchSpy);

    const { container } = render(<DealCountdown workerUrl="https://timer.example.com/deal" locale="en" />);
    await act(async () => {
      // Flush pending promise continuations.
    });
    expect(container).toBeEmptyDOMElement();
    expect(fetchSpy).toHaveBeenCalled();
  });

  it('renders nothing when the worker is unavailable', async () => {
    const fetchSpy = vi.fn().mockRejectedValue(new Error('network down'));
    vi.stubGlobal('fetch', fetchSpy);

    const { container } = render(<DealCountdown workerUrl="https://timer.example.com/deal" locale="en" />);
    expect(container.firstElementChild).toHaveAttribute('data-testid', 'deal-countdown-placeholder');

    await act(async () => {
      // Flush pending promise continuations.
    });
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText(/Deal ended/i)).not.toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalled();
  });

  it('renders nothing when the worker responds with an error status', async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({}),
    });
    vi.stubGlobal('fetch', fetchSpy);

    const { container } = render(<DealCountdown workerUrl="https://timer.example.com/deal" locale="en" />);
    await act(async () => {
      // Flush pending promise continuations.
    });
    expect(container).toBeEmptyDOMElement();
    expect(fetchSpy).toHaveBeenCalled();
  });

  it('shows the ended state for a worker-reported past expiry', async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ endTime: '2026-12-20T00:00:00Z' }),
    });
    vi.stubGlobal('fetch', fetchSpy);

    render(<DealCountdown workerUrl="https://timer.example.com/deal" locale="en" />);
    await act(async () => {
      // Flush pending promise continuations.
    });
    expect(screen.getByText(/Deal ended/i)).toBeInTheDocument();
    expect(screen.queryByRole('time')).not.toBeInTheDocument();
  });

  it('shows a countdown only for a valid future expiry and ticks down', () => {
    render(
      <DealCountdown initialEndTime="2026-12-27T12:00:00Z" locale="en" workerUrl={undefined} />,
    );

    const time = screen.getByRole('time');
    expect(time).toHaveAttribute('dateTime', '2026-12-27T12:00:00Z');
    // 10:00 -> 12:00 = 2 hours.
    expect(time).toHaveAttribute('aria-label', expect.stringContaining('2 hours, 0 minutes'));

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole('time')).toHaveAttribute('aria-label', expect.stringContaining('1 hours, 59 minutes'));
  });

  it('reserves the countdown slot while the worker request is pending', async () => {
    let resolveFetch: ((value: unknown) => void) | undefined;
    const fetchSpy = vi.fn().mockReturnValue(
      new Promise((resolve) => {
        resolveFetch = resolve;
      }),
    );
    vi.stubGlobal('fetch', fetchSpy);

    const { container } = render(
      <DealCountdown
        workerUrl="https://timer.example.com/deal"
        locale="en"
        className="justify-self-end"
      />,
    );

    const placeholder = container.firstElementChild;
    expect(placeholder).toHaveAttribute('data-testid', 'deal-countdown-placeholder');
    expect(placeholder).toHaveClass('deal-countdown', 'invisible', 'justify-self-end');
    expect(placeholder).toHaveAttribute('aria-hidden', 'true');
    expect(placeholder).not.toHaveTextContent('00');
    expect(screen.queryByRole('time')).not.toBeInTheDocument();

    await act(async () => {
      resolveFetch?.({
        ok: true,
        json: async () => ({ endTime: '2026-12-27T12:00:00Z' }),
      });
    });

    expect(container.firstElementChild).not.toHaveClass('invisible');
    expect(screen.getByRole('time')).toHaveAttribute('dateTime', '2026-12-27T12:00:00Z');
  });

  it('accepts a verified expiry from the worker', async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ endTime: '2026-12-27T12:00:00Z', serverTime: '2026-12-27T10:00:00Z' }),
    });
    vi.stubGlobal('fetch', fetchSpy);

    render(<DealCountdown workerUrl="https://timer.example.com/deal" locale="en" />);
    await act(async () => {
      // Flush pending promise continuations.
    });
    expect(screen.getByRole('time')).toHaveAttribute('dateTime', '2026-12-27T12:00:00Z');
    expect(fetchSpy).toHaveBeenCalledWith('https://timer.example.com/deal', expect.anything());
  });
});
