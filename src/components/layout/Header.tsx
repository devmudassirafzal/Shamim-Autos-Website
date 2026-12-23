import { Heart, User } from 'lucide-react';
import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';
import { SearchTrigger } from '@/components/search/SearchTrigger';
import { CartLink } from './CartLink';
import { HeaderFrame } from './HeaderFrame';
import { MainNav } from './MainNav';
import { MobileMenu } from './MobileMenu';
import { VehiclePill } from './VehiclePill';

export const iconLink =
  'relative grid size-11 place-items-center rounded-pill text-fg transition-colors duration-fast hover:bg-hover hover:text-neon';

export function Header() {
  return (
    <HeaderFrame>
      <Logo className="w-32 origin-left transition-transform duration-slow ease-out-expo group-data-scrolled/header:scale-[0.88] lg:w-40" />
      <MainNav />
      <div className="flex items-center gap-1">
        <SearchTrigger className={iconLink} />
        <VehiclePill />
        <Link href="/wishlist" aria-label="Wishlist" className={`${iconLink} max-lg:hidden`}>
          <Heart className="size-5" aria-hidden />
        </Link>
        <Link href="/account" aria-label="Your account" className={`${iconLink} max-lg:hidden`}>
          <User className="size-5" aria-hidden />
        </Link>
        <CartLink className={iconLink} />
        <MobileMenu />
      </div>
    </HeaderFrame>
  );
}
