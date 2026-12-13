import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BottomNav } from './BottomNav';
import { SidebarNew } from './SidebarNew';
import { TopHeader } from './TopHeader';

const mobileHeaderProps = {
  onToggleSidebar: () => undefined,
  sidebarHidden: true,
  isMobile: true,
};

describe('admin shell mobile navigation', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false }));
  });

  afterEach(() => vi.unstubAllGlobals());

  it('opens the mobile search view with a focused input and returns focus on close', async () => {
    render(<MemoryRouter><TopHeader {...mobileHeaderProps} /></MemoryRouter>);

    const trigger = screen.getByRole('button', { name: 'Search' });
    trigger.focus();
    fireEvent.click(trigger);

    const input = await screen.findByRole('combobox', { name: 'Global search' });
    await waitFor(() => expect(input).toHaveFocus());

    fireEvent.change(input, { target: { value: 'inv' } });
    fireEvent.keyDown(input, { key: 'Escape' });

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Quick actions' })).not.toBeInTheDocument();
    });
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('renders six flexible bottom-navigation destinations with the active one marked', () => {
    render(
      <MemoryRouter initialEntries={['/inventory']}>
        <BottomNav />
      </MemoryRouter>,
    );

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(6);
    expect(links[1]).toHaveAttribute('aria-current', 'page');
    expect(links[0]).not.toHaveAttribute('aria-current');
    links.forEach((link) => {
      expect(link).toHaveClass('mobile-bottom-nav__link');
    });
  });

  it('shows the mobile drawer and backdrop only while it is open', () => {
    const { container, rerender } = render(
      <MemoryRouter>
        <SidebarNew
          isMobile
          collapsed={false}
          onToggleCollapse={() => undefined}
          hidden={false}
          onClose={() => undefined}
        />
      </MemoryRouter>,
    );

    const drawer = screen.getByLabelText('Primary navigation');
    expect(drawer).toHaveAttribute('data-state', 'open');
    expect(drawer).not.toHaveAttribute('aria-hidden');
    expect(container.querySelector('.sidebar-backdrop')).not.toBeNull();

    rerender(
      <MemoryRouter>
        <SidebarNew
          isMobile
          collapsed={false}
          onToggleCollapse={() => undefined}
          hidden
          onClose={() => undefined}
        />
      </MemoryRouter>,
    );

    expect(drawer).toHaveAttribute('data-state', 'closed');
    expect(drawer).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('.sidebar-backdrop')).toBeNull();
  });
});
