import { type Tool } from './catalog';

// Small vector scenes. Keep the strokes visible even on a narrow phone.
export function Art({ tool: t }: { tool: Tool }) {
  const ink = t.color, light = t.bg, key='paint'+t.id;
  function coin(cx: number, cy: number, symbol: string, radius=19) {
    return <g transform={`translate(${cx} ${cy})`}>
      <circle cy="3" r={radius} fill={ink} stroke={ink} />
      <circle r={radius} fill="#ffcb64" stroke="#fff" strokeWidth="2"/>
      <circle r={radius-4} fill="#ffe09b" stroke="#ecad39" strokeWidth="1"/>
      <text y={radius*.38} textAnchor="middle" fontFamily="Arial, sans-serif" fill="#754305" fontSize={radius*1.04} fontWeight="700" stroke="none">{symbol}</text>
    </g>;
  }
  const page=<g stroke={ink} strokeWidth="1.6">
    <rect x="71" y="19" width="68" height="79" rx="6" fill={ink}/>
    <rect x="66" y="14" width="68" height="79" rx="6" fill="white"/>
    <path d="M77 28h25m-25 9h44" strokeWidth="4"/>
    <path d="M78 51h42m-42 9h31m-31 10h33m-33 10h19" opacity=".35" strokeWidth="3"/>
  </g>;
  return <svg className="tool-art" viewBox="0 0 224 116" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
    <defs>
      <linearGradient id={key} x1="0" x2=".9" y1="0" y2="1"><stop stopColor="#fff" stopOpacity=".45"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></linearGradient>
    </defs>
    <ellipse cx="112" cy="100" rx="71" ry="6" fill={ink} opacity=".105"/>
    <path d="M27 54c55-45 143-52 171-15 20 28-78 61-135 44C38 76 26 66 27 54" stroke={ink} strokeWidth="1.2" opacity=".26" strokeDasharray="3 5" fill="none"/>
    <g fill={ink} opacity=".72"><circle cx="48" cy="38" r="2.6"/><circle cx="189" cy="63" r="2.7"/><path d="M168 12l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM40 68l1.8 4.2L46 74l-4.2 1.8L40 80l-1.8-4.2L34 74l4.2-1.8z"/></g>
    <g stroke={ink} strokeWidth="1.9">
      {t.id==='pricing' && <>
        <g transform="rotate(-10 101 65)">
          <rect x="56" y="28" width="96" height="65" rx="8" fill={ink}/>
          <rect x="52" y="23" width="96" height="65" rx="8" fill="white"/>
          <path d="M64 36h24M65 76h69" opacity=".35" strokeWidth="3"/>
          <path d="M65 62l20-12 17 7 29-19m-13 0h13v13" strokeWidth="4.5" fill="none"/>
          <path d="M65 68l20-12 17 7 29-19v26H65" stroke="none" fill={light}/>
        </g>
        <g transform="rotate(14 148 76)"><path d="M118 56h42l16 17-16 20h-42z" fill={ink}/><circle cx="163" cy="73" r="2.9" fill="white"/><text x="128" y="82" stroke="none" fontSize="24" fill="#fff" fontWeight="bold">%</text></g>
      </>}
      {t.id==='rebate' && <>
        <g transform="rotate(-9 105 55)">{page}</g>
        <path d="M164 59a26 26 0 0 0-36-23m-1-8-4 13 15 2" fill="none" strokeWidth="4"/>
        {coin(145,76,'¥',23)}
      </>}
      {t.id==='eu-cost' && <>
        <path d="M64 47l49-19 45 17-50 23z" fill="#fff8e7"/>
        <path d="M64 47l44 21v32L64 79z" fill="#ffd688"/><path d="M108 68l50-23v34l-50 21z" fill="#f6b653"/>
        <path d="M81 40l46 20v11l10-4V55L92 36Z" fill="#fff"/><path d="M74 65l13 6m-13 0 8 4" strokeWidth="2.7"/>
        <path d="M75 25l78-15-26 29-8-14-16 7 7-10z" fill="#fff"/><path d="M110 22l43-12-34 15" fill="none"/>
        {coin(156,81,'€',18)}
      </>}
      {t.id==='workbench' && <>
        <g transform="rotate(8 95 50)"><rect x="77" y="12" width="65" height="71" rx="5" fill={light}/></g>
        <g transform="rotate(-7 101 55)">{page}</g>
        <path d="M152 77l16 16" strokeWidth="10"/>
        <circle cx="137" cy="62" r="24" fill="#fff" strokeWidth="5"/><circle cx="137" cy="62" r="19" fill={light} stroke="none"/>
        <path d="M126 62l8 8 13-15" strokeWidth="4" fill="none"/>
      </>}
      {t.id==='reconcile' && <>
        <rect x="63" y="24" width="99" height="71" rx="8" fill={ink}/><rect x="58" y="20" width="99" height="71" rx="8" fill="#fff"/>
        <path d="M58 40h99M78 13v15m57-15v15" strokeWidth="4"/>
        <path d="M75 53h32m-32 12h24m-24 12h17" opacity=".5" strokeWidth="5"/>
        <circle cx="143" cy="75" r="25" fill={ink} stroke="#fff" strokeWidth="2"/>
        <path d="M130 70h24l-6-6m7 16h-24l6 6" stroke="#fff" strokeWidth="3" fill="none"/>
      </>}
      {t.id==='documents' && <>
        <path d="M55 44V27q0-5 6-5h30l12 11h48q6 0 6 6v49H55Z" fill={ink}/>
        <g transform="rotate(7 126 60)">{page}</g>
        <path d="M57 91l-6-41q-1-5 5-5h94q6 0 6 6l6 40q0 4-6 4H64q-6 0-7-4Z" fill={light}/>
        <path d="M60 91l-6-41h91l6 40" stroke="none" fill={'url(#'+key+')'}/>
        <path d="M69 62h31m-30 9h15" fill="none" strokeWidth="4"/>
        <circle cx="146" cy="77" r="22" fill="#ffdb83" strokeWidth="2.5"/><path d="M146 64v13l10 5" strokeWidth="3.5" fill="none"/>
      </>}
    </g>
  </svg>
}
