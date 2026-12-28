/** A drawn place for venues without a photo: an indoor hall, or a pitch outdoors. Decorative. */
export function VenueArt({ indoor }: { indoor: boolean }) {
  const turf = [-1.96, -1.68, -1.4, -1.12, -0.84, -0.56, -0.28, 0, 0.28, 0.56, 0.84, 1.12, 1.4, 1.68];
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden="true" data-venue-art={indoor ? 'hall' : 'pitch'}>
      <rect width="800" height="500" fill={indoor ? '#e2e9e4' : '#dff0f7'} />
      {indoor ? (
        <>
          {[90, 135, 195, 275, 380, 520].map((x) => <path key={x} d={`M${400 - x} 270Q400 ${270 - x * 1.02} ${400 + x} 270`} fill="none" stroke="#b3bfb7" strokeWidth={1 + x / 110} />)}
          {[[55, 196, 7], [95, 160, 11], [165, 100, 18], [265, 28, 27]].flatMap(([x, y, r]) => [-1, 1].map((s) => <ellipse key={`${x}${s}`} cx={400 + s * x!} cy={y} rx={r} ry={r! * 0.35} fill="#fff" />))}
        </>
      ) : <path d="M0 270V214Q60 176 120 212Q180 160 260 210Q330 180 390 214Q460 168 540 208Q620 172 690 210Q750 184 800 212V270Z" fill="#8cc983" />}
      <rect y="270" width="800" height="230" fill="#2f9422" />
      {turf.map((a) => <path key={a} d={`M${400 + a * 70} 270L${400 + a * 430} 520L${400 + (a + 0.14) * 430} 520L${400 + (a + 0.14) * 70} 270Z`} fill="#3DAF2C" opacity=".55" />)}
      <g stroke="#fff" fill="none" strokeWidth="4"><path d="M255 275H545M255 275L30 500M545 275L770 500M318 275L292 312H508L482 275M75 452H725" /><ellipse cx="400" cy="452" rx="150" ry="42" /></g>
      <path d="M352 275V228H448V275" stroke="#fff" strokeWidth="5" fill="#fff" fillOpacity=".3" />
    </svg>
  );
}

/** A plain drawn map behind the "Show map" button: nothing is asked from Google before the visitor presses it. */
export function MapArt() {
  const roads: [string, number][] = [['M-20 330L300 250L560 300L840 180', 20], ['M250 -20L300 250L240 520', 16], ['M560 -20L560 300L640 520', 14], ['M-20 120L270 130L560 90L840 60', 10], ['M300 250L420 520', 9], ['M-20 440L250 430L620 440L840 400', 10]];
  return (
    <svg viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden="true">
      <rect width="800" height="500" fill="#eef0e8" /><path d="M340 110L545 105L548 285L310 240Z" fill="#cfe8c8" /><path d="M660 380Q760 330 840 360V520H640Z" fill="#cde4ee" />
      {roads.map(([d, w]) => <path key={d} d={d} fill="none" stroke="#d3d5cd" strokeWidth={w + 4} />)}
      {roads.map(([d, w]) => <path key={d} d={d} fill="none" stroke="#fff" strokeWidth={w} />)}
    </svg>
  );
}
