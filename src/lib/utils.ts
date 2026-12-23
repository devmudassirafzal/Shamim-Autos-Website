import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Teaches the merger our own type scale, so a later size replaces an earlier one.
const twMerge = extendTailwindMerge<'type-scale'>({
  extend: {
    classGroups: {
      'type-scale': [
        {
          type: [
            'display-xl',
            'display-lg',
            'h1',
            'h2',
            'h3',
            'h4',
            'body-lg',
            'body',
            'small',
            'mono-label',
          ],
        },
      ],
    },
  },
});

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
