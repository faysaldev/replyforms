export function Plane({ id = "wing" }: { id?: string }) {
  return (
    <svg aria-hidden="true" className="rf-plane" viewBox="0 0 116 98" fill="none">
      <path d="M2 31 114 2 44 56Z" fill="#ff8e5e" />
      <path d="M44 56 114 2 45 85Z" fill="#d84013" />
      <path d="m45 85 16-33 20 11Z" fill="#b82b09" />
      <path d="M55 58 114 2 90 78Z" fill="#ff5b25" />
      <path d="M2 31 114 2 44 56Z" fill={`url(#${id})`} />
      <defs>
        <linearGradient id={id} x1="2" y1="25" x2="70" y2="6" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffb886" />
          <stop offset="1" stopColor="#ff884e" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function Scenery() {
  return (
    <div className="rf-scene" aria-hidden>
      <div className="rf-sun" />
      <div className="rf-land" />
      <svg viewBox="0 0 154 93" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.7" className="rf-birds">
        <path d="M44 31q11-1 18 8 3-10 17-14M3 62q8-2 13 4 2-6 10-9M103 54q9-1 15 6 3-7 12-9" />
      </svg>
      <div className="rf-flight">
        <svg viewBox="0 0 270 145" fill="none">
          <path
            d="M1 141C49 140 136 115 129 71C124 38 69 63 98 92C130 124 198 71 225 27"
            stroke="#ea6a3c"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="5 7"
          />
        </svg>
        <Plane />
      </div>
    </div>
  )
}
