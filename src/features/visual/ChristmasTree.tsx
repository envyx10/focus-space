import './christmas.css'

/** A small Christmas tree with presents, tucked in the corner of the task column. Purely decorative. */
export default function ChristmasTree() {
  return (
    <div className="xmas-tree" aria-hidden="true">
      <svg viewBox="0 0 124 132" width="100%" height="100%">
        <defs>
          <linearGradient id="tree-green" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3fb06a" />
            <stop offset="1" stopColor="#1c6e3f" />
          </linearGradient>
          <radialGradient id="tree-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffe27a" stopOpacity=".55" />
            <stop offset="1" stopColor="#ffe27a" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* glow behind the star */}
        <circle cx="62" cy="14" r="16" fill="url(#tree-glow)" />
        {/* trunk and tiers */}
        <rect x="55" y="104" width="14" height="10" rx="1.5" fill="#7a4a2b" />
        <path d="M62 52 L102 108 H22 Z" fill="url(#tree-green)" />
        <path d="M62 34 L93 82 H31 Z" fill="url(#tree-green)" />
        <path d="M62 17 L85 54 H39 Z" fill="url(#tree-green)" />
        {/* tier shadows give it some depth */}
        <path d="M31 82 Q62 90 93 82 L96 86 Q62 96 28 86 Z" fill="#0f4a2a" opacity=".35" />
        <path d="M39 54 Q62 61 85 54 L87 58 Q62 66 37 58 Z" fill="#0f4a2a" opacity=".35" />
        {/* garland of lights */}
        <path d="M43 50 Q62 58 82 49" stroke="#ffe27a" strokeWidth="1.2" fill="none" opacity=".8" />
        <path d="M36 78 Q62 88 90 78" stroke="#ffe27a" strokeWidth="1.2" fill="none" opacity=".8" />
        <path d="M28 102 Q62 114 97 102" stroke="#ffe27a" strokeWidth="1.2" fill="none" opacity=".8" />
        {/* baubles */}
        <circle cx="55" cy="44" r="3" fill="#ef4444" />
        <circle cx="70" cy="48" r="2.6" fill="#facc15" />
        <circle cx="48" cy="72" r="3.2" fill="#60a5fa" />
        <circle cx="66" cy="70" r="3" fill="#ef4444" />
        <circle cx="80" cy="76" r="2.8" fill="#facc15" />
        <circle cx="38" cy="98" r="3.4" fill="#facc15" />
        <circle cx="58" cy="96" r="3.2" fill="#ef4444" />
        <circle cx="76" cy="99" r="3.4" fill="#60a5fa" />
        <circle cx="90" cy="100" r="2.8" fill="#ef4444" />
        {/* star */}
        <path d="M62 3l2.9 6.2 6.7.8-5 4.6 1.3 6.7L62 18l-5.9 3.3 1.3-6.7-5-4.6 6.7-.8z" fill="#ffd84a" stroke="#f59e0b" strokeWidth=".8" strokeLinejoin="round" />
        {/* presents */}
        <g>
          <rect x="6" y="106" width="26" height="22" rx="1.5" fill="#dc2626" />
          <rect x="17" y="106" width="4" height="22" fill="#fff" opacity=".9" />
          <rect x="6" y="114" width="26" height="4" fill="#fff" opacity=".9" />
          <path d="M19 106c-7-9-13-1-6 0zM19 106c7-9 13-1 6 0z" fill="#fff" />
        </g>
        <g>
          <rect x="92" y="110" width="26" height="18" rx="1.5" fill="#f5b83a" />
          <rect x="103" y="110" width="4" height="18" fill="#c0262d" />
          <rect x="92" y="117" width="26" height="3.5" fill="#c0262d" />
          <path d="M105 110c-6-8-11-1-5 0zM105 110c6-8 11-1 5 0z" fill="#c0262d" />
        </g>
        <g>
          <rect x="38" y="116" width="18" height="12" rx="1.2" fill="#3b82f6" />
          <rect x="45" y="116" width="3" height="12" fill="#fff" opacity=".9" />
          <path d="M46.5 116c-4-6-8-1-4 0zM46.5 116c4-6 8-1 4 0z" fill="#fff" />
        </g>
        <g>
          <rect x="62" y="119" width="16" height="9" rx="1" fill="#8b5cf6" />
          <rect x="68.5" y="119" width="3" height="9" fill="#fde68a" />
        </g>
      </svg>
    </div>
  )
}
