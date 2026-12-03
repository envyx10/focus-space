import './christmas.css'

const BULBS: [number, number, string][] = [
  [52, 40, '#d7263d'],
  [44, 68, '#f2b705'],
  [62, 72, '#d7263d'],
  [34, 88, '#3fa66b'],
  [70, 88, '#f2b705'],
  [48, 54, '#3fa66b'],
  [58, 30, '#f2b705'],
  [28, 78, '#d7263d'],
  [76, 80, '#3fa66b'],
]

/** A small winter scene in the corner of the task column: tree with twinkling lights, presents, a snowman and candy canes. Purely decorative. */
export default function ChristmasTree() {
  return (
    <div className="xmas-tree" aria-hidden="true">
      <svg viewBox="0 0 320 114" width="100%" height="100%" fill="none" strokeLinejoin="round" strokeLinecap="round">
        <defs>
          <radialGradient id="xmas-aura" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#ffd27a" stopOpacity=".42" />
            <stop offset=".55" stopColor="#ffb347" stopOpacity=".14" />
            <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="xmas-spill" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#ffd27a" stopOpacity=".5" />
            <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
          </radialGradient>
          <filter id="xmas-glow" x="-200%" y="-200%" width="500%" height="500%">
            <feGaussianBlur stdDeviation="1.8" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {/* warm glow of the lights, behind everything */}
        <ellipse className="xmas-aura" cx="130" cy="58" rx="84" ry="70" fill="url(#xmas-aura)" />
        <ellipse className="xmas-aura" cx="130" cy="112" rx="70" ry="7" fill="url(#xmas-spill)" />
        {/* snowman */}
        <g stroke="var(--fg)" strokeWidth="1.4" fill="var(--bg)">
          <path d="M40 62 L63 50 M44 79 L26 70" />
          <circle cx="46" cy="100" r="13" />
          <circle cx="46" cy="79" r="9.5" />
          <circle cx="46" cy="63" r="7" />
          <path d="M39 57 H53 M42 57 V49 H50 V57" />
        </g>
        <path d="M40 70 Q46 73 52 70" stroke="#d7263d" strokeWidth="3" />
        <path d="M51 72 V80" stroke="#d7263d" strokeWidth="3" />
        <path d="M47 64 L55 66 L47 67 Z" fill="#f08a24" />
        <g fill="var(--fg)">
          <circle cx="43.5" cy="62" r="1" />
          <circle cx="48.5" cy="62" r="1" />
          <circle cx="46" cy="79" r="1" />
          <circle cx="46" cy="85" r="1" />
        </g>
        {/* candy canes */}
        <g strokeWidth="3" fill="none">
          <path d="M10 112 V98 a5 5 0 0 1 10 0" stroke="#fff" />
          <path d="M10 112 V98 a5 5 0 0 1 10 0" stroke="#d7263d" strokeDasharray="3 4" />
          <path d="M22 112 V102 a4 4 0 0 1 8 0" stroke="#fff" />
          <path d="M22 112 V102 a4 4 0 0 1 8 0" stroke="#d7263d" strokeDasharray="3 4" />
        </g>
        <g transform="translate(78 0)">
          {/* tiers, bottom to top: each one is filled with the background so the lines behind stay hidden */}
          <g stroke="var(--fg)" strokeWidth="1.4" fill="var(--bg)" strokeLinejoin="miter">
            <path d="M52 36 L89 92 H15 Z" />
            <path d="M52 22 L79 62 H25 Z" />
            <path d="M52 12 L68 38 H36 Z" />
          </g>
          <rect x="47" y="92" width="10" height="8" fill="var(--fg)" />
          {/* garland */}
          <g stroke="var(--accent)" strokeWidth="1" strokeDasharray="1.5 3.5" opacity=".9">
            <path d="M40 34 L64 30" />
            <path d="M31 58 L73 52" />
            <path d="M22 86 L82 78" />
          </g>
          {/* twinkling lights */}
          {BULBS.map(([cx, cy, fill], i) => (
            <circle key={i} className="xmas-bulb" cx={cx} cy={cy} r="2.4" fill={fill} filter="url(#xmas-glow)" style={{ animationDelay: `${(i * 0.37) % 2.2}s` }} />
          ))}
          {/* star: a four-point sparkle */}
          <path
            className="xmas-star"
            d="M52 0 L54.2 5.8 L60 8 L54.2 10.2 L52 16 L49.8 10.2 L44 8 L49.8 5.8 Z"
            fill="#ffd45e"
            filter="url(#xmas-glow)"
          />
          {/* presents */}
          <g stroke="var(--fg)" strokeWidth="1.4" fill="var(--bg)" strokeLinejoin="miter">
            <rect x="5" y="96" width="22" height="16" />
            <path d="M16 96 V112 M5 103 H27" />
            <path d="M16 96 L11 91 M16 96 L21 91" />
            <rect x="62" y="103" width="14" height="9" />
            <path d="M69 103 V112" />
          </g>
          <rect x="79" y="99" width="20" height="13" fill="#d7263d" />
          <path d="M89 99 V112 M79 105.5 H99" stroke="#fff" strokeWidth="1.4" />
          <rect x="30" y="104" width="14" height="8" fill="var(--accent)" />
          <path d="M37 104 V112" stroke="var(--on-accent)" strokeWidth="1.4" />
        </g>
        {/* chalet */}
        <g>
          <ellipse className="xmas-aura" cx="232" cy="112" rx="38" ry="6" fill="url(#xmas-spill)" />
          <g stroke="var(--fg)" strokeWidth="1.4" fill="var(--bg)" strokeLinejoin="miter">
            <rect x="268" y="62" width="9" height="16" />
            <rect x="196" y="84" width="76" height="28" />
            <path d="M189 86 L234 58 L279 86 Z" />
          </g>
          <path d="M191.5 85 L234 59.5 L276.5 85" stroke="#fff" strokeWidth="3" />
          <path d="M268 62 H277" stroke="#fff" strokeWidth="2.5" />
          <g fill="#ffd27a" className="xmas-window" filter="url(#xmas-glow)">
            <rect x="203" y="92" width="14" height="12" />
            <rect x="251" y="92" width="14" height="12" />
          </g>
          <g stroke="var(--fg)" strokeWidth="1.2">
            <rect x="203" y="92" width="14" height="12" />
            <rect x="251" y="92" width="14" height="12" />
            <path d="M210 92 V104 M203 98 H217 M258 92 V104 M251 98 H265" />
            <rect x="226" y="93" width="16" height="19" fill="var(--bg)" />
          </g>
          <circle cx="238" cy="103" r="1" fill="var(--fg)" />
          <path d="M226 93 L234 86 L242 93" stroke="var(--accent)" strokeWidth="1.4" />
          {/* eave lights */}
          {[198, 208, 218, 228, 238, 248, 258, 268].map((x, i) => (
            <circle
              key={x}
              className="xmas-bulb"
              cx={x}
              cy="85.5"
              r="1.5"
              fill={['#d7263d', '#ffd45e', '#3fa66b'][i % 3]}
              style={{ animationDelay: `${(i * 0.29) % 2}s` }}
            />
          ))}
          {/* chimney smoke */}
          {[0, 1, 2].map((i) => (
            <circle key={i} className="xmas-smoke" cx="272.5" cy="58" r={2.5 + i} fill="var(--fg)" style={{ animationDelay: `${i * 1.4}s` }} />
          ))}
        </g>
        {/* ground */}
        <path d="M0 112.7 H320" stroke="var(--line-strong)" strokeWidth="1" />
      </svg>
    </div>
  )
}
