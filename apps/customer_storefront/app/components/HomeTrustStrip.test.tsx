import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HomeTrustStrip } from './HomeTrustStrip';

describe('HomeTrustStrip', () => {
  it('omits the eyebrow while keeping higher-contrast fact dividers', () => {
    render(<HomeTrustStrip />);

    expect(screen.queryByText('Your Neighborhood Family Grocer')).not.toBeInTheDocument();

    const facts = screen.getByText('Delivery coverage').closest('dl');
    expect(facts).toHaveClass('grid-cols-2', 'border-[#b8b1a4]', 'lg:grid-cols-4');
    expect(facts?.closest('section')).toHaveAttribute('data-whatsapp-avoid');

    const factItems = facts?.querySelectorAll(':scope > div');
    expect(factItems?.[0]).toHaveClass('border-b', 'border-r', 'border-[#b8b1a4]');
    expect(factItems?.[3]).toHaveClass('lg:border-r-0');
  });
});
