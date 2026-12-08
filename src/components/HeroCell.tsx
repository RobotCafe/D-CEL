// The large battery-cell illustration for the front page, from
// media/dcel-logo-set (dcel-hero-battery.svg). Inline so the sprout can sway.

export function HeroCell() {
  return (
    <div className="hero-cell" aria-hidden="true">
      <svg viewBox="0 0 260 260">
        <g transform="translate(130 132) rotate(32) translate(-120 -118)">
          <defs>
            <clipPath id="hc-top"><path d="M70 62V100A50 14 0 0 0 170 100V62Z" /></clipPath>
            <clipPath id="hc-bot"><path d="M70 178A50 14 0 0 0 170 178V205A50 14 0 0 1 70 205Z" /></clipPath>
          </defs>
          <path d="M70 62V205A50 14 0 0 0 170 205V62Z" fill="#F6F3EC" />
          <path d="M70 62V100A50 14 0 0 0 170 100V62Z" fill="#1F2421" />
          <path d="M70 178A50 14 0 0 0 170 178V205A50 14 0 0 1 70 205Z" fill="#1F2421" />
          <rect x="76" y="50" width="13" height="80" fill="#5A615C" clipPath="url(#hc-top)" />
          <rect x="76" y="160" width="13" height="70" fill="#5A615C" clipPath="url(#hc-bot)" />
          <path d="M96 120H120C142 120 155 135 155 153C155 171 142 186 120 186H96ZM110 133V173H120C133 173 141 164 141 153C141 142 133 133 120 133Z" fill="#1F2421" fillRule="evenodd" />
          <path d="M117.75 84H122.25V89.75H128V94.25H122.25V100H117.75V94.25H112V89.75H117.75Z" fill="#F6F3EC" />
          <rect x="110" y="203.5" width="20" height="4.5" rx="1" fill="#F6F3EC" />
          <path d="M70 62V205A50 14 0 0 0 170 205V62Z" fill="none" stroke="#1F2421" strokeWidth="4.5" strokeLinejoin="round" />
          <path d="M70 100A50 14 0 0 0 170 100M70 178A50 14 0 0 0 170 178" fill="none" stroke="#1F2421" strokeWidth="4.5" />
          <ellipse cx="120" cy="62" rx="50" ry="14" fill="#BDB9A9" stroke="#1F2421" strokeWidth="4.5" />
          <ellipse cx="120" cy="62" rx="36" ry="9" fill="#F6F3EC" stroke="#1F2421" strokeWidth="3.5" />
          <path d="M105 45V59A15 5 0 0 0 135 59V45Z" fill="#BDB9A9" stroke="#1F2421" strokeWidth="3.5" strokeLinejoin="round" />
          <ellipse cx="120" cy="45" rx="15" ry="5" fill="#F6F3EC" stroke="#1F2421" strokeWidth="3.5" />
          <path d="M120 45C118 36 124 28 120 20" fill="none" stroke="#1F2421" strokeWidth="3.4" strokeLinecap="round" />
          <path className="hc-leaf-l" d="M120.5 24C108 26 97 19 94 7C108 4 119.5 11 120.5 24Z" fill="#2F6B4F" stroke="#1F2421" strokeWidth="2.8" strokeLinejoin="round" />
          <path className="hc-leaf-r" d="M120.5 20C123 10 135 4 148 6C147 19 136 25 120.5 20Z" fill="#2F6B4F" stroke="#1F2421" strokeWidth="2.8" strokeLinejoin="round" />
        </g>
      </svg>
    </div>
  );
}
