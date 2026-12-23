/** The ring and the tick draw themselves like a neon tube switching on. */
export const DrawnCheck = () => (
  <svg
    viewBox="0 0 96 96"
    className="size-28 text-accent-ink drop-shadow-[0_0_12px_rgb(144_242_13/0.5)]"
    fill="none"
    stroke="currentColor"
    strokeWidth={5}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <circle
      cx="48"
      cy="48"
      r="42"
      pathLength={1}
      strokeDasharray={1}
      className="origin-center -rotate-90 animate-draw [animation-duration:900ms]"
    />
    <path
      d="M29 49.5 42.5 63 68 35"
      pathLength={1}
      strokeDasharray={1}
      className="animate-draw [animation-delay:650ms] [animation-duration:500ms]"
    />
  </svg>
);
