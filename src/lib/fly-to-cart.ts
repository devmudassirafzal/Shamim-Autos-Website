const calm = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
  Boolean((navigator as { connection?: { saveData?: boolean } }).connection?.saveData);

const visibleCart = () =>
  [...document.querySelectorAll<HTMLElement>('[data-cart-icon]')].find(
    (icon) => icon.getClientRects().length > 0,
  );

/**
 * Sends a copy of the product picture to the cart icon, then bounces the icon.
 * Transform and opacity only. Does nothing for people who asked for less motion or data.
 */
export async function flyToCart(from: Element | null | undefined): Promise<void> {
  const picture = from?.closest('[data-fly-root]')?.querySelector('img');
  const cart = visibleCart();
  if (!cart || calm()) return;

  const start = picture?.getBoundingClientRect();
  // Pictures scrolled out of view have nowhere sensible to fly from.
  if (picture && start && start.width > 0 && start.bottom > 0 && start.top < window.innerHeight) {
    const end = cart.getBoundingClientRect();
    const size = Math.min(start.width, start.height, 220);
    const copy = document.createElement('img');
    copy.src = picture.currentSrc || picture.src;
    copy.alt = '';
    copy.setAttribute('aria-hidden', 'true');
    Object.assign(copy.style, {
      position: 'fixed',
      left: `${start.left + (start.width - size) / 2}px`,
      top: `${start.top + (start.height - size) / 2}px`,
      width: `${size}px`,
      height: `${size}px`,
      objectFit: 'cover',
      borderRadius: '12px',
      pointerEvents: 'none',
      zIndex: 'var(--z-toast)',
    });
    document.body.append(copy);
    const x = end.left + end.width / 2 - (start.left + start.width / 2);
    const y = end.top + end.height / 2 - (start.top + start.height / 2);
    try {
      await copy.animate(
        [
          { transform: 'translate(0, 0) scale(1)', opacity: 1 },
          // A small lift first, so the path curves instead of sliding straight.
          { transform: `translate(${x * 0.35}px, ${y * 0.35 - 40}px) scale(0.7)`, opacity: 1, offset: 0.45 },
          { transform: `translate(${x}px, ${y}px) scale(0.1)`, opacity: 0.4 },
        ],
        { duration: 620, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
      ).finished;
    } catch {
      // Cancelled by leaving the page.
    } finally {
      copy.remove();
    }
  }
  cart.animate(
    [
      { transform: 'scale(1)' },
      { transform: 'scale(1.35)' },
      { transform: 'scale(0.92)' },
      { transform: 'scale(1)' },
    ],
    { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
  );
}
