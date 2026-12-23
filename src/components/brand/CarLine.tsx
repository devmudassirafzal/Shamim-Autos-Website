import { type SVGProps } from 'react';

/**
 * The car from the logo as open strokes, traced over the master file.
 * Every path has pathLength={1}, so a "draw" animation is just stroke-dashoffset 1 → 0.
 * Paths are ordered the way a pen would draw the car: outline first, details last.
 */
export const CAR_LINE_VIEWBOX = '0 0 1136 200';

export const CAR_LINE_PATHS = [
  { id: 'roof', d: 'M30 140C72 123 116 110 163 102C222 70 300 15 468 14C580 14 668 48 738 88' },
  { id: 'hood', d: 'M563 106C640 95 740 93 827 98C943 105 1046 126 1107 160C1118 168 1124 182 1129 194' },
  { id: 'window', d: 'M443 106L198 101C248 46 330 29 410 29C484 29 526 64 563 106' },
  { id: 'windscreen', d: 'M490 29C527 43 561 72 587 101' },
  { id: 'rear-pillar', d: 'M264 68C255 78 251 90 250 102' },
  { id: 'mirror', d: 'M433 90C447 73 490 72 508 94Z' },
  { id: 'fender', d: 'M563 106C652 104 732 114 807 133' },
  { id: 'hood-crease', d: 'M727 107C800 110 870 122 930 135C985 130 1040 138 1087 152' },
  { id: 'stripe', d: 'M677 122C520 113 360 117 207 121L247 142C360 124 520 117 677 122' },
  {
    id: 'rear-arch',
    d: 'M7 170C52 138 108 124 160 124C200 126 222 142 238 157L193 167C175 148 150 140 120 141C80 142 40 152 7 170Z',
  },
  {
    id: 'side-panel',
    d: 'M207 182L267 162C350 140 440 131 520 131H620C598 140 582 154 570 173C480 171 400 173 335 179',
  },
  { id: 'front-arch', d: 'M590 183C608 151 644 134 683 134C728 134 760 154 775 185' },
  { id: 'headlight-near', d: 'M943 183C915 153 872 142 788 146C795 172 818 187 900 190' },
  { id: 'headlight-far', d: 'M1107 161C1050 147 998 142 943 148C951 174 970 188 1010 190' },
] as const;

type CarLineProps = SVGProps<SVGSVGElement> & { title?: string };

export function CarLine({ title, strokeWidth = 2.5, ...props }: CarLineProps) {
  return (
    <svg
      viewBox={CAR_LINE_VIEWBOX}
      fill="none"
      stroke="#fff"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      {...props}
    >
      {CAR_LINE_PATHS.map(({ id, d }) => (
        <path key={id} d={d} pathLength={1} data-part={id} />
      ))}
    </svg>
  );
}
