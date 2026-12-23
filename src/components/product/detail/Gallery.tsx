'use client';

import { ChevronLeft, ChevronRight, Expand, Play } from 'lucide-react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { type PointerEvent as ReactPointerEvent, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export type GalleryImage = { url: string; alt: string; width: number; height: number };

const Lightbox = dynamic(() => import('./Lightbox'), { ssr: false });

type GalleryProps = { images: GalleryImage[]; videoUrl: string | null; name: string };

/**
 * Large picture with thumbnails. Phones swipe between pictures (native scroll snap);
 * desktops get a zoom lens on hover. Both open a full-screen view with pinch and tap zoom.
 */
export function Gallery({ images, videoUrl, name }: GalleryProps) {
  const [active, setActive] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const slides = images.length + (videoUrl ? 1 : 0);
  const isVideo = (index: number) => videoUrl !== null && index === images.length;

  const goTo = (index: number) => {
    const next = (index + slides) % slides;
    setActive(next);
    const node = track.current;
    if (node) node.scrollTo({ left: node.clientWidth * next, behavior: 'smooth' });
  };

  return (
    <div className="grid gap-3 lg:grid-cols-[4.5rem_minmax(0,1fr)] lg:gap-4">
      <div className="relative lg:order-2">
        <div
          ref={track}
          onScroll={(event) => {
            const node = event.currentTarget;
            const index = Math.round(node.scrollLeft / node.clientWidth);
            if (index !== active) setActive(index);
          }}
          className="flex aspect-square snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain rounded-card border border-line bg-carbon lg:overflow-hidden"
          aria-roledescription="carousel"
          aria-label={`Pictures of ${name}`}
        >
          {images.map((image, index) => (
            <div
              key={image.url}
              className="relative w-full shrink-0 snap-center"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${slides}`}
            >
              <ZoomLens image={image} priority={index === 0} onOpen={() => setFullscreen(true)} />
            </div>
          ))}
          {videoUrl && (
            <div
              className="relative grid w-full shrink-0 snap-center place-items-center bg-void"
              aria-roledescription="slide"
            >
              {isVideo(active) && (
                <video
                  src={videoUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="size-full object-contain"
                >
                  <track kind="captions" />
                </video>
              )}
            </div>
          )}
        </div>
        {slides > 1 && (
          <>
            <button
              type="button"
              onClick={() => goTo(active - 1)}
              aria-label="Previous picture"
              className="absolute top-1/2 left-3 grid size-11 -translate-y-1/2 place-items-center rounded-pill border border-line-strong bg-void/70 text-white backdrop-blur transition-colors hover:border-neon max-lg:hidden"
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => goTo(active + 1)}
              aria-label="Next picture"
              className="absolute top-1/2 right-3 grid size-11 -translate-y-1/2 place-items-center rounded-pill border border-line-strong bg-void/70 text-white backdrop-blur transition-colors hover:border-neon max-lg:hidden"
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
            <p
              className="absolute bottom-3 left-3 rounded-pill bg-void/70 px-3 py-1 font-mono text-xs text-white backdrop-blur lg:hidden"
              aria-hidden
            >
              {active + 1} / {slides}
            </p>
          </>
        )}
        {!isVideo(active) && (
          <button
            type="button"
            onClick={() => setFullscreen(true)}
            aria-label="View pictures full screen"
            className="absolute right-3 bottom-3 grid size-11 place-items-center rounded-pill border border-line-strong bg-void/70 text-white backdrop-blur transition-colors hover:border-neon"
          >
            <Expand className="size-5" aria-hidden />
          </button>
        )}
      </div>

      {slides > 1 && (
        <ul
          className="flex [scrollbar-width:none] gap-2 overflow-x-auto lg:order-1 lg:flex-col"
          aria-label="Choose a picture"
        >
          {images.map((image, index) => (
            <li key={image.url} className="shrink-0">
              <Thumb
                active={active === index}
                label={`Show picture ${index + 1}`}
                onClick={() => goTo(index)}
              >
                <Image src={image.url} alt="" fill sizes="72px" className="object-cover" />
              </Thumb>
            </li>
          ))}
          {videoUrl && (
            <li className="shrink-0">
              <Thumb active={isVideo(active)} label="Play the video" onClick={() => goTo(images.length)}>
                <span className="grid size-full place-items-center bg-graphite text-neon">
                  <Play className="size-6 fill-current" aria-hidden />
                </span>
              </Thumb>
            </li>
          )}
        </ul>
      )}

      {fullscreen && (
        <Lightbox
          images={images}
          start={Math.min(active, images.length - 1)}
          name={name}
          onClose={(index) => {
            setFullscreen(false);
            goTo(index);
          }}
        />
      )}
    </div>
  );
}

function Thumb({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active || undefined}
      className={cn(
        'relative block size-16 overflow-hidden rounded-control border-2 bg-carbon transition-[border-color,opacity] duration-fast lg:size-[4.5rem]',
        active ? 'border-neon' : 'border-transparent opacity-70 hover:opacity-100',
      )}
    >
      {children}
    </button>
  );
}

/** Desktop only: the picture grows under the pointer. Transform only, so it stays smooth. */
function ZoomLens({
  image,
  priority,
  onOpen,
}: {
  image: GalleryImage;
  priority: boolean;
  onOpen: () => void;
}) {
  const [origin, setOrigin] = useState<string | null>(null);
  const move = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType !== 'mouse') return;
    const box = event.currentTarget.getBoundingClientRect();
    setOrigin(
      `${((event.clientX - box.left) / box.width) * 100}% ${((event.clientY - box.top) / box.height) * 100}%`,
    );
  };
  return (
    <button
      type="button"
      onClick={onOpen}
      onPointerMove={move}
      onPointerLeave={() => setOrigin(null)}
      className="relative block size-full cursor-zoom-in overflow-hidden"
      aria-label="Open picture full screen"
      tabIndex={-1}
    >
      <Image
        src={image.url}
        alt={image.alt}
        fill
        priority={priority}
        sizes="(min-width: 1280px) 600px, (min-width: 1024px) 48vw, 100vw"
        className="object-cover transition-transform duration-base ease-out-expo"
        style={origin ? { transform: 'scale(2)', transformOrigin: origin } : undefined}
      />
    </button>
  );
}
