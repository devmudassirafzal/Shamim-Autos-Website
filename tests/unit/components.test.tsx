import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/ui/button';
import { pageList } from '@/components/ui/pagination';
import { Price } from '@/components/ui/price';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { newsletterSchema } from '@/schemas/newsletter';
import { cartCount, useCart } from '@/stores/cart';

afterEach(cleanup);

describe('Button', () => {
  it('cannot be pressed while loading', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    );
    const button = screen.getByRole('button');
    await userEvent.click(button, { pointerEventsCheck: 0 });
    expect(onClick).not.toHaveBeenCalled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });
});

describe('Price', () => {
  it('hides the old price when it is not higher', () => {
    render(<Price amount={100000} compareAt={90000} />);
    expect(screen.getByText('Rs 1,000')).toBeInTheDocument();
    expect(screen.queryByText('Rs 900')).not.toBeInTheDocument();
  });
});

describe('QuantityStepper', () => {
  it('stops at both limits', async () => {
    const Demo = () => {
      const [value, setValue] = useState(1);
      return <QuantityStepper value={value} onChange={setValue} max={2} />;
    };
    render(<Demo />);
    expect(screen.getByRole('button', { name: 'One less' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'One more' }));
    expect(screen.getByRole('status')).toHaveTextContent('2');
    expect(screen.getByRole('button', { name: 'One more' })).toBeDisabled();
  });
});

describe('pageList', () => {
  it.each([
    [1, 1, [1]],
    [1, 3, [1, 2, 3]],
    [4, 12, [1, 2, 3, 4, 5, 'gap', 12]],
    [6, 12, [1, 'gap', 5, 6, 7, 'gap', 12]],
    [12, 12, [1, 'gap', 11, 12]],
  ])('page %i of %i', (page, total, expected) => {
    expect(pageList(page, total)).toEqual(expected);
  });
});

describe('cart', () => {
  it('adds, changes and removes lines', () => {
    const { setQuantity } = useCart.getState();
    setQuantity('a', 2);
    setQuantity('b', 1);
    setQuantity('a', 3);
    expect(cartCount(useCart.getState())).toBe(4);
    setQuantity('a', 0);
    expect(useCart.getState().lines).toEqual([{ variantId: 'b', quantity: 1 }]);
  });
});

describe('newsletter email', () => {
  it('tidies good addresses and rejects bad ones', () => {
    expect(newsletterSchema.parse({ email: '  Ali@Example.com ' })).toEqual({ email: 'ali@example.com' });
    expect(newsletterSchema.safeParse({ email: 'ali@' }).success).toBe(false);
  });
});
