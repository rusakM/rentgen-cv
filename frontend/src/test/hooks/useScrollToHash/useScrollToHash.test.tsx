import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { useScrollToHash } from '../../../hooks/useScrollToHash';

function HashScrollHarness(): ReactElement {
  useScrollToHash();
  return <section id="pricing">Pricing</section>;
}

describe('useScrollToHash', () => {
  it('scrolls matching section into view when URL contains a hash anchor', () => {
    const scrollIntoViewMock = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoViewMock;

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }} initialEntries={['/#pricing']}>
        <HashScrollHarness />
      </MemoryRouter>,
    );

    expect(scrollIntoViewMock).toHaveBeenCalledWith({ behavior: 'smooth' });
  });
});
