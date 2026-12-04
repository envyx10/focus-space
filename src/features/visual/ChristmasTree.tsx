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
      <svg viewBox="0 0 230 114" width="100%" height="100%" fill="none" strokeLinejoin="round" strokeLinecap="round">
        {/* snowman: twig arms out of the middle ball, drawn first so the body covers their roots */}
        <path
          d="M38 79 L27 71 M30.5 73.5 L29 68.5 M30.5 73.5 L25.5 74 M54 79 L65 72 M61.5 74.3 L63 69.5"
          stroke="var(--fg)"
          strokeWidth="1.2"
        />
        {/* the balls overlap, bottom to top, so each one sits in the one below instead of touching it */}
        <g stroke="var(--fg)" strokeWidth="1.4" fill="var(--bg)">
          <circle cx="46" cy="99" r="13" />
          <circle cx="46" cy="80" r="9.5" />
          <circle cx="46" cy="64" r="7.2" />
        </g>
        {/* scarf round the neck, its end hanging down one side */}
        <path d="M39.6 70.6 Q46 74.2 52.4 70.6" stroke="#d7263d" strokeWidth="3" />
        <path d="M50.5 72.2 L52.8 80.5" stroke="#d7263d" strokeWidth="2.6" />
        {/* top hat, tipped a little, sitting on the head */}
        <g transform="rotate(-10 46 58)">
          <rect x="41" y="47.5" width="10" height="10" rx="1" fill="var(--fg)" />
          <rect x="41" y="54.5" width="10" height="2" fill="#d7263d" />
          <path d="M37.5 58 H54.5" stroke="var(--fg)" strokeWidth="2" />
        </g>
        <path d="M46.5 64.6 L53.5 66.2 L46.5 66.8 Z" fill="#f08a24" />
        <path d="M43.2 67.6 Q46 69.4 48.8 67.6" stroke="var(--fg)" strokeWidth="0.9" />
        <g fill="var(--fg)">
          <circle cx="43.6" cy="62.4" r="0.95" />
          <circle cx="48.4" cy="62.4" r="0.95" />
          <circle cx="46" cy="77" r="0.95" />
          <circle cx="46" cy="81.5" r="0.95" />
          <circle cx="46" cy="86" r="0.95" />
        </g>
        {/* candy canes */}
        <g strokeWidth="3" fill="none">
          <path d="M10 112 V98 a5 5 0 0 1 10 0" stroke="#fff" />
          <path d="M10 112 V98 a5 5 0 0 1 10 0" stroke="#d7263d" strokeDasharray="2.5 2.5" strokeLinecap="butt" />
          <path d="M22 112 V102 a4 4 0 0 1 8 0" stroke="#fff" />
          <path d="M22 112 V102 a4 4 0 0 1 8 0" stroke="#d7263d" strokeDasharray="2.5 2.5" strokeLinecap="butt" />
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
            <circle key={i} className="xmas-bulb" cx={cx} cy={cy} r="2.2" fill={fill} style={{ animationDelay: `${(i * 0.37) % 2.2}s` }} />
          ))}
          {/* star: a four-point sparkle */}
          <path
            className="xmas-star"
            d="M52 0 L54.2 5.8 L60 8 L54.2 10.2 L52 16 L49.8 10.2 L44 8 L49.8 5.8 Z"
            fill="#f2b705"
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
      </svg>
    </div>
  )
}
