import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

describe('admin shell navigation', () => {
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

  it('keeps secondary header actions in a keyboard-operable mobile menu', async () => {
    render(<MemoryRouter><TopHeader {...mobileHeaderProps} /></MemoryRouter>);

    const trigger = screen.getByRole('button', { name: 'More actions' });
    fireEvent.click(trigger);

    const menu = await screen.findByRole('menu', { name: 'More actions' });
    expect(menu).toBeInTheDocument();
    expect(screen.getAllByRole('menuitem')).toHaveLength(4);
    await waitFor(() => expect(screen.getByRole('menuitem', { name: /Language/ })).toHaveFocus());

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('renders five flexible bottom-navigation destinations with full customer naming and the active one marked', () => {
    render(
      <MemoryRouter initialEntries={['/inventory']}>
        <BottomNav />
      </MemoryRouter>,
    );

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(5);
    expect(links[1]).toHaveAttribute('aria-current', 'page');
    expect(links[0]).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Customer Ledger' })).toHaveTextContent('Customers');
    expect(screen.queryByRole('link', { name: 'Social' })).not.toBeInTheDocument();
    links.forEach((link) => {
      expect(link).toHaveClass('mobile-bottom-nav__link');
    });
  });

  it('offers a desktop toggle and never expands the drawer on pointer hover', async () => {
    const toggle = vi.fn();
    render(
      <MemoryRouter>
        <TopHeader {...mobileHeaderProps} isMobile={false} sidebarHidden={false} collapsed onToggleCollapse={toggle} />
        <SidebarNew isMobile={false} collapsed onToggleCollapse={toggle} hidden={false} />
      </MemoryRouter>,
    );
    const drawer = screen.getByLabelText('Primary navigation');
    fireEvent.mouseEnter(drawer);
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 85)); });
    expect(drawer).not.toHaveClass('sidebar-hover-expanded');
    const trigger = screen.getByRole('button', { name: 'Expand sidebar' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);
    expect(toggle).toHaveBeenCalledTimes(1);
    fireEvent.mouseLeave(drawer);
    expect(toggle).toHaveBeenCalledTimes(1);
  });

  it('keeps collapsed desktop destinations named, tooltipped, and marks the active route', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <SidebarNew
          isMobile={false}
          collapsed
          onToggleCollapse={() => undefined}
          hidden={false}
        />
      </MemoryRouter>,
    );

    const dashboard = screen.getByRole('link', { name: 'Dashboard' });
    expect(dashboard).toHaveAttribute('title', 'Dashboard');
    expect(dashboard).toHaveAttribute('aria-current', 'page');
    expect(dashboard.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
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
