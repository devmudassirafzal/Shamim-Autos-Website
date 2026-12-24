import { Banknote, Clock, Landmark, Mail, MapPin, Phone, Smartphone } from 'lucide-react';
import Link from 'next/link';
import { BrandIcon } from '@/components/brand/BrandIcon';
import { Logo } from '@/components/brand/Logo';
import { NewsletterForm } from '@/components/forms/NewsletterForm';
import { FOOTER_COLUMNS } from '@/config/navigation';
import { site, whatsappLink } from '@/config/site';
import { getStoreInfo } from '@/server/store-info';
import { ThemeToggle } from './ThemeToggle';

const PAYMENTS = [
  { label: 'Cash on Delivery', Icon: Banknote },
  { label: 'JazzCash', Icon: Smartphone },
  { label: 'EasyPaisa', Icon: Smartphone },
  { label: 'Bank transfer', Icon: Landmark },
];

const contactRow = 'type-small flex min-h-10 items-center gap-3 text-muted';
const contactLink = `${contactRow} transition-colors hover:text-neon`;
const icon = 'size-4 shrink-0 text-neon';

export async function Footer() {
  const store = await getStoreInfo();
  return (
    <footer className="surface-dark relative overflow-hidden border-t border-line">
      <div className="absolute inset-0 texture-grid" aria-hidden />
      <div className="relative container-page grid gap-12 pt-16 pb-8">
        <div className="grid gap-10 lg:grid-cols-[1fr_1fr_1fr] lg:gap-16">
          <div className="grid content-start gap-6">
            <Logo className="w-56" sizes="224px" lazy />
            <p className="max-w-sm text-muted type-body">{site.promise}</p>
            {store.social.length > 0 && (
              <ul className="-ml-3 flex">
                {store.social.map(({ name, label, href }) => (
                  <li key={name}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={label}
                      className="grid size-11 place-items-center text-muted transition-colors hover:text-neon"
                    >
                      <BrandIcon name={name} className="size-5" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <address className="grid content-start not-italic">
            <h2 className="mb-2 type-mono-label text-fg">Talk to us</h2>
            <a href={site.phone.href} className={contactLink}>
              <Phone className={icon} aria-hidden /> {site.phone.display}
            </a>
            <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className={contactLink}>
              <BrandIcon name="whatsapp" className={icon} /> WhatsApp {site.phone.display}
            </a>
            {store.phones.map((phone) => (
              <a key={phone.href} href={phone.href} className={contactLink}>
                <Phone className={icon} aria-hidden /> {phone.display}
              </a>
            ))}
            {store.email && (
              <a href={`mailto:${store.email}`} className={contactLink}>
                <Mail className={icon} aria-hidden /> {store.email}
              </a>
            )}
            {store.address ? (
              store.mapUrl ? (
                <a href={store.mapUrl} target="_blank" rel="noopener noreferrer" className={contactLink}>
                  <MapPin className={icon} aria-hidden /> {store.address}
                </a>
              ) : (
                <p className={contactRow}>
                  <MapPin className={icon} aria-hidden /> {store.address}
                </p>
              )
            ) : (
              <a
                href={whatsappLink('Hi Shamim Autos, please send me your shop location and opening hours.')}
                target="_blank"
                rel="noopener noreferrer"
                className={contactLink}
              >
                <MapPin className={icon} aria-hidden /> Get our location and opening hours
              </a>
            )}
            {store.openingHours.length > 0 && (
              <p className={`${contactRow} items-start py-2`}>
                <Clock className={`${icon} mt-0.5`} aria-hidden />
                <span className="grid gap-1">
                  {store.openingHours.map((line) => (
                    <span key={line}>{line}</span>
                  ))}
                </span>
              </p>
            )}
          </address>
          <NewsletterForm />
        </div>

        <nav
          aria-label="Footer"
          className="grid grid-cols-2 gap-x-6 gap-y-10 border-t border-line pt-10 md:grid-cols-3 lg:grid-cols-5"
        >
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <h2 className="mb-2 type-mono-label text-fg">{column.title}</h2>
              <ul>
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="flex min-h-10 items-center text-muted transition-colors type-small hover:text-neon"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-t border-line pt-6">
          <ul aria-label="Ways to pay" className="flex flex-wrap gap-2">
            {PAYMENTS.map(({ label, Icon }) => (
              <li
                key={label}
                className="flex h-9 items-center gap-2 rounded-pill border border-line-strong px-3 text-muted type-small"
              >
                <Icon className="size-4" aria-hidden /> {label}
              </li>
            ))}
          </ul>
          <ThemeToggle />
        </div>
        <p className="text-muted type-small">
          © {new Date().getFullYear()} {site.name}. All rights reserved.
        </p>
      </div>
      <p
        aria-hidden
        className="relative -mb-[2.2vw] text-center font-display text-[11.6vw] leading-none font-black whitespace-nowrap text-outline italic select-none max-lg:pb-(--mobile-nav-height)"
      >
        SHAMIM AUTOS
      </p>
    </footer>
  );
}
