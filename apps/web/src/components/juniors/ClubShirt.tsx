/** The club shirt on the interest form: the child's name and the last two digits of the birth year, as they are filled in. */
export function ClubShirt({ name, placeholder, year, small }: { name: string; placeholder: string; year: string; small: boolean }) {
  const letters = [...(name || placeholder)], shown = letters.length > 14 ? `${letters.slice(0, 13).join('')}…` : letters.join('');
  const size = Math.min(22, 150 / Math.min(letters.length, 14));   // fits the shirt's width
  return (
    <svg aria-hidden="true" viewBox="0 0 250 236" className={`h-auto max-w-full transition-[width] duration-300 motion-reduce:transition-none sm:w-44 ${small ? 'w-24' : 'w-44'}`} data-junior-shirt>
      <path d="M85 12 L20 48 L42 100 L64 90 L64 224 L186 224 L186 90 L208 100 L230 48 L165 12 C 150 40 100 40 85 12 Z" fill="#3DAF2C" stroke="#0b0b0b" strokeWidth="5" strokeLinejoin="round" />
      <path d="M85 12 C 100 40 150 40 165 12" fill="none" stroke="#EDF70F" strokeWidth="9" />
      <g className="font-display" fill="#0b0b0b" fontWeight="900" textAnchor="middle">
        <text x="125" y="98" fontSize={size}>{shown.toLocaleUpperCase()}</text>
        <text x="125" y="182" fontSize="84">{year ? year.slice(2) : '?'}</text>
      </g>
    </svg>
  );
}
