import './christmas.css'

/** A small line-art Christmas tree with presents, in the corner of the task column. Purely decorative. */
export default function ChristmasTree() {
  return (
    <div className="xmas-tree" aria-hidden="true">
      <svg viewBox="0 0 104 114" width="100%" height="100%" fill="none" strokeLinejoin="miter" strokeLinecap="square">
        {/* tiers, bottom to top: each one is filled with the background so the lines behind stay hidden */}
        <g stroke="var(--fg)" strokeWidth="1.4" fill="var(--bg)">
          <path d="M52 36 L89 92 H15 Z" />
          <path d="M52 22 L79 62 H25 Z" />
          <path d="M52 12 L68 38 H36 Z" />
        </g>
        <rect x="47" y="92" width="10" height="8" fill="var(--fg)" />
        {/* garland and baubles in the accent colour */}
        <g stroke="var(--accent)" strokeWidth="1" strokeDasharray="1.5 3.5" opacity=".9">
          <path d="M40 34 L64 30" />
          <path d="M31 58 L73 52" />
          <path d="M22 86 L82 78" />
        </g>
        <g fill="var(--accent)">
          <circle cx="52" cy="40" r="1.9" />
          <circle cx="44" cy="68" r="1.9" />
          <circle cx="62" cy="72" r="1.9" />
          <circle cx="34" cy="88" r="1.9" />
          <circle cx="70" cy="88" r="1.9" />
          {/* star: a four-point sparkle */}
          <path d="M52 0 L54.2 5.8 L60 8 L54.2 10.2 L52 16 L49.8 10.2 L44 8 L49.8 5.8 Z" />
        </g>
        {/* presents: outlined boxes with a single ribbon line, one filled with the accent */}
        <g stroke="var(--fg)" strokeWidth="1.4" fill="var(--bg)">
          <rect x="5" y="96" width="22" height="16" />
          <path d="M16 96 V112 M5 103 H27" />
          <path d="M16 96 L11 91 M16 96 L21 91" />
          <rect x="62" y="103" width="14" height="9" />
          <path d="M69 103 V112" />
        </g>
        <g>
          <rect x="79" y="99" width="20" height="13" fill="var(--accent)" />
          <path d="M89 99 V112 M79 105.5 H99" stroke="var(--on-accent)" strokeWidth="1.4" />
        </g>
        <path d="M0 112.7 H104" stroke="var(--line-strong)" strokeWidth="1" />
      </svg>
    </div>
  )
}
