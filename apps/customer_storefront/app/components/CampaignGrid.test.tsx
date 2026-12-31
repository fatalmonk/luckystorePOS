import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DELIVERY_POLICY } from '../lib/deliveryData';
import { CampaignGrid } from './CampaignGrid';
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
describe('CampaignGrid', () => {
  it('filters nearby areas without promising coverage of every street', () => {
    render(<CampaignGrid />);
    const dialog = document.querySelector('dialog')!;
    dialog.showModal = () => dialog.setAttribute('open', '');
    fireEvent.click(screen.getByRole('link', { name: 'Check delivery area' }));
    expect(dialog).toHaveTextContent(DELIVERY_POLICY.extendedDeliveryCopy.en);
    const area = within(screen.getByRole('dialog')).getByRole('searchbox');
    fireEvent.change(area, { target: { value: 'Parade' } });
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(1);
    fireEvent.change(area, { target: { value: 'Unknown street' } });
    expect(within(dialog).getByRole('status')).toHaveTextContent('Please call to check');
  });

  it('gives the hero a clear story, search, and local delivery terms', () => {
    render(<CampaignGrid />);

    const title = screen.getByRole('heading', {
      level: 1,
      name: 'A well-stocked home starts here.',
    });
    const hero = title.closest('section');
    expect(hero).not.toBeNull();

    expect(within(hero!).queryByText('Your Neighborhood Family Grocer')).not.toBeInTheDocument();
    expect(hero!.querySelector('.grocer-origin')).toBeNull();
    const heroSearch = within(hero!).getByRole('search', { name: 'Search groceries' });
    expect(heroSearch).toHaveAttribute('action', '/category');
    expect(within(heroSearch).getByRole('searchbox')).toHaveAttribute('name', 'q');
    expect(within(hero!).getByLabelText('A tote of everyday Lucky Store groceries')).toBeInTheDocument();
    const heroImage = hero!.querySelector('.campaign-feature img');
    expect(heroImage).toHaveAttribute('width', '1600');
    expect(heroImage).toHaveAttribute('height', '696');
    expect(heroImage).toHaveAttribute('fetchpriority', 'high');
    if (process.env.NEXT_PUBLIC_IMAGE_RESIZE === '1') {
      expect(heroImage?.getAttribute('srcset')).toContain('/cdn-cgi/image/width=828,quality=75,format=auto,fit=scale-down/images/hero-reference.webp 828w');
    } else {
      expect(heroImage).toHaveAttribute('src', '/images/hero-reference.webp');
      expect(heroImage).not.toHaveAttribute('srcset');
    }
    expect(within(hero!).getByText('৳500+ within 1 km')).toBeInTheDocument();
    expect(within(hero!).queryByText('Healthy Living')).not.toBeInTheDocument();
    expect(within(hero!).queryByText('Pantry Staples')).not.toBeInTheDocument();
    expect(within(hero!).queryByText(/Top Choice/i)).not.toBeInTheDocument();

    expect(within(hero!).queryByText('Stocked daily')).not.toBeInTheDocument();
    expect(within(hero!.querySelector('.campaign-feature')!).getByRole('link', { name: 'Shop groceries' })).toHaveAttribute(
      'href',
      '/category',
    );
    expect(within(hero!).getByRole('link', { name: 'Check delivery area' })).toHaveAttribute(
      'href',
      '/delivery',
    );
    expect(within(hero!).queryByText(/Within 1 km/)).toBeInTheDocument();
    expect(within(hero!).queryByText('Everyday')).not.toBeInTheDocument();
  });

  it('does not render the old themed rail controls inside the hero', () => {
    render(<CampaignGrid />);

    expect(screen.queryByRole('button', { name: 'Previous products' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next products' })).not.toBeInTheDocument();
  });

  it('uses shared semantic campaign roles and readable functional type', () => {
    render(<CampaignGrid />);

    const hero = screen
      .getByRole('heading', {
        level: 1,
        name: 'A well-stocked home starts here.',
      })
      .closest('section')!;

    expect(hero).toHaveClass('campaign-hero');
    expect(hero).toHaveAttribute('data-whatsapp-avoid');
    expect(hero.querySelectorAll('.hero-discovery')).toHaveLength(0);
  });

  it('renders localized delivery link as inline-flex without hidden class in en and bn', () => {
    const { unmount } = render(<CampaignGrid locale="en" />);
    const enDelivery = screen.getByRole('link', { name: 'Check delivery area' });
    expect(enDelivery).toHaveAttribute('href', '/delivery');
    expect(enDelivery).toHaveAttribute('data-cro', 'hero-delivery-eligibility');
    expect(enDelivery).toHaveClass('inline-flex');
    expect(enDelivery).not.toHaveClass('hidden');

    unmount();

    render(<CampaignGrid locale="bn" />);
    const bnDelivery = screen.getByRole('link', { name: /ডেলিভারি/i });
    expect(bnDelivery).toHaveAttribute('href', '/bn/delivery');
    expect(bnDelivery).toHaveAttribute('data-cro', 'hero-delivery-eligibility');
    expect(bnDelivery).toHaveClass('inline-flex');
    expect(bnDelivery).not.toHaveClass('hidden');
  });
});
