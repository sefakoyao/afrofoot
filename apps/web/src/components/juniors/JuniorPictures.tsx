import { Ball } from '@afrofoot/ui/football';
import { Kids } from './JuniorsArt';

/**
 * Drawings for the juniors page's livelier sections (release 0.123.0): one small picture per fact and per way to help,
 * the scenes of "The group at a glance", and the pitch of "How it starts". Decorative: the text next to them says the same.
 */
const PICTURES = {
  age: <><circle cx="60" cy="38" r="24" fill="#5b3a29" /><path d="M36 34 C 36 6 84 6 84 34 C 76 22 46 22 36 34 Z" fill="#1d1d1d" /><path d="M37 34 C 24 46 24 60 30 72 M83 34 C 96 46 96 60 90 72" stroke="#1d1d1d" strokeWidth="7" strokeLinecap="round" fill="none" /><circle cx="52" cy="40" r="3" fill="#0b0b0b" /><circle cx="68" cy="40" r="3" fill="#0b0b0b" /><path d="M52 49 Q60 57 68 49" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M34 90 C 34 66 86 66 86 90 Z" fill="#3DAF2C" stroke="#fff" strokeWidth="3" /></>,
  where: <><circle cx="96" cy="18" r="12" fill="#EDF70F" stroke="#0b0b0b" strokeWidth="2" /><path d="M8 48 L60 18 L112 48 V84 H8 Z" fill="#ffffff" stroke="#0b0b0b" strokeWidth="3" strokeLinejoin="round" /><rect x="20" y="54" width="80" height="30" fill="#7fd06f" /><path d="M60 54 V84" stroke="#fff" strokeWidth="2" /><circle cx="60" cy="69" r="8" fill="none" stroke="#fff" strokeWidth="2" /><Ball x={34} y={76} r={7} /></>,
  when: <><rect x="18" y="14" width="84" height="70" rx="12" fill="#ffffff" stroke="#0b0b0b" strokeWidth="3" /><path d="M18 34 H102" stroke="#0b0b0b" strokeWidth="3" /><path d="M38 8 V20 M82 8 V20" stroke="#0b0b0b" strokeWidth="5" strokeLinecap="round" /><Ball x={42} y={58} r={13} /><Ball x={78} y={58} r={13} /></>,
  fee: <><rect x="26" y="30" width="68" height="52" rx="10" fill="#3DAF2C" stroke="#0b0b0b" strokeWidth="3" /><path d="M42 30 C 42 8 78 8 78 30" fill="none" stroke="#0b0b0b" strokeWidth="4" /><rect x="38" y="52" width="44" height="22" rx="6" fill="#EDF70F" stroke="#0b0b0b" strokeWidth="2" /><path d="M54 63 H66" stroke="#0b0b0b" strokeWidth="3" strokeLinecap="round" /></>,
  lang: <><path d="M10 14 H62 a8 8 0 0 1 8 8 V42 a8 8 0 0 1 -8 8 H34 L22 62 V50 H10 a8 8 0 0 1 -8 -8 V22 a8 8 0 0 1 8 -8 Z" fill="#EDF70F" stroke="#0b0b0b" strokeWidth="2.5" /><text x="36" y="39" textAnchor="middle" fontWeight="900" fontSize="18" fill="#0b0b0b">Hei!</text><path d="M60 40 H108 a8 8 0 0 1 8 8 V66 a8 8 0 0 1 -8 8 V86 L96 74 H60 a8 8 0 0 1 -8 -8 V48 a8 8 0 0 1 8 -8 Z" fill="#ffffff" stroke="#0b0b0b" strokeWidth="2.5" /><text x="84" y="63" textAnchor="middle" fontWeight="900" fontSize="15" fill="#0b0b0b">Hello!</text></>,
  coach: <><path d="M20 8 C 40 30 60 30 66 40" stroke="#25791a" strokeWidth="5" fill="none" /><path d="M36 40 H104 V54 H84 A24 24 0 1 1 36 54 Z" fill="#EDF70F" stroke="#0b0b0b" strokeWidth="3" strokeLinejoin="round" /><circle cx="60" cy="60" r="9" fill="#ffffff" stroke="#0b0b0b" strokeWidth="3" /><path d="M100 26 L108 16 M88 24 L90 12" stroke="#0b0b0b" strokeWidth="3" strokeLinecap="round" /></>,
  help: <><path d="M24 88 V44 a7 7 0 0 1 14 0 V30 a7 7 0 0 1 14 0 V88 Z" fill="#8a5a3c" /><path d="M68 88 V34 a7 7 0 0 1 14 0 V46 a7 7 0 0 1 14 0 V88 Z" fill="#f1c9a5" /><rect x="20" y="66" width="36" height="24" rx="5" fill="#3DAF2C" /><rect x="64" y="66" width="36" height="24" rx="5" fill="#ff8a1f" /><path d="M60 8 V20 M44 12 L49 21 M76 12 L71 21" stroke="#0b0b0b" strokeWidth="3" strokeLinecap="round" /></>,
  kit: <><path d="M44 10 L16 26 L26 46 L36 42 V74 H84 V42 L94 46 L104 26 L76 10 C 70 22 50 22 44 10 Z" fill="#3DAF2C" stroke="#0b0b0b" strokeWidth="3" strokeLinejoin="round" /><text x="60" y="60" textAnchor="middle" fontWeight="900" fontSize="24" fill="#0b0b0b">8</text></>,
  gear: <><path d="M22 80 L36 26 H46 L60 80 Z" fill="#ff8a1f" stroke="#0b0b0b" strokeWidth="3" strokeLinejoin="round" /><path d="M30 52 H52" stroke="#fff" strokeWidth="7" /><path d="M12 82 H70" stroke="#0b0b0b" strokeWidth="4" strokeLinecap="round" /><Ball x={88} y={64} r={20} /></>,
} as const;
export type PictureName = keyof typeof PICTURES;

export const Picture = ({ name, className = '' }: { name: PictureName; className?: string }) => (
  <svg aria-hidden="true" viewBox="0 0 120 90" direction="ltr" className={className}>{PICTURES[name]}</svg>
);

const SCENES = {
  age: <><rect width="520" height="300" fill="#e0f4db" /><circle cx="460" cy="50" r="26" fill="#EDF70F" /><path d="M0 210 C 160 180 340 220 520 180 V300 H0 Z" fill="#3DAF2C" /><g transform="translate(22 48) scale(.67)"><Kids /></g></>,
  winter: <><rect width="520" height="300" fill="#dfeaf3" /><path d="M30 130 L260 40 L490 130 V260 H30 Z" fill="#ffffff" stroke="#0b0b0b" strokeWidth="5" strokeLinejoin="round" /><rect x="70" y="150" width="380" height="110" fill="#7fd06f" /><path d="M260 150 V260 M70 150 H450" stroke="#fff" strokeWidth="4" /><circle cx="260" cy="205" r="28" fill="none" stroke="#fff" strokeWidth="4" /><path d="M70 180 H92 V232 H70 M450 180 H428 V232 H450" fill="none" stroke="#fff" strokeWidth="4" /><rect y="260" width="520" height="40" fill="#b9d0e0" /><circle cx="50" cy="40" r="5" fill="#ffffff" /><circle cx="120" cy="70" r="5" fill="#ffffff" /><circle cx="170" cy="24" r="5" fill="#ffffff" /><circle cx="340" cy="30" r="5" fill="#ffffff" /><circle cx="400" cy="66" r="5" fill="#ffffff" /><circle cx="470" cy="30" r="5" fill="#ffffff" /><circle cx="500" cy="100" r="5" fill="#ffffff" /><circle cx="20" cy="110" r="5" fill="#ffffff" /><Ball x={330} y={226} r={15} /></>,
  summer: <><rect width="520" height="300" fill="#e0f4db" /><circle cx="440" cy="60" r="34" fill="#EDF70F" /><circle cx="440" cy="60" r="48" fill="none" stroke="#EDF70F" strokeWidth="5" strokeDasharray="9 11" /><rect x="57" y="120" width="6" height="16" fill="#8a5a3c" /><circle cx="60" cy="112" r="14" fill="#25791a" /><rect x="107" y="110" width="6" height="16" fill="#8a5a3c" /><circle cx="110" cy="102" r="14" fill="#25791a" /><rect x="167" y="116" width="6" height="16" fill="#8a5a3c" /><circle cx="170" cy="108" r="14" fill="#25791a" /><rect x="327" y="114" width="6" height="16" fill="#8a5a3c" /><circle cx="330" cy="106" r="14" fill="#25791a" /><path d="M0 126 H520 V300 H0 Z" fill="#3DAF2C" /><path d="M40 150 H480 L510 280 H10 Z M260 150 V280" fill="none" stroke="#fff" strokeWidth="4" /><ellipse cx="260" cy="212" rx="52" ry="26" fill="none" stroke="#fff" strokeWidth="4" /><Ball x={340} y={232} r={16} /></>,
  fee: <><rect width="520" height="300" fill="#f7fab8" /><g transform="translate(130 50) scale(2.2)"><rect x="26" y="30" width="68" height="52" rx="10" fill="#3DAF2C" stroke="#0b0b0b" strokeWidth="3" /><path d="M42 30 C 42 8 78 8 78 30" fill="none" stroke="#0b0b0b" strokeWidth="4" /><rect x="38" y="52" width="44" height="22" rx="6" fill="#EDF70F" stroke="#0b0b0b" strokeWidth="2" /><path d="M54 63 H66" stroke="#0b0b0b" strokeWidth="3" strokeLinecap="round" /></g></>,
  lang: <><rect width="520" height="300" fill="#e0f4db" /><path d="M0 240 H520 V300 H0 Z" fill="#3DAF2C" /><rect x="14" y="18" width="96" height="58" rx="24" fill="#EDF70F" stroke="#0b0b0b" strokeWidth="3" /><text x="62.0" y="56" textAnchor="middle" fontWeight="900" fontSize="26" fill="#0b0b0b">Hei!</text><rect x="128" y="8" width="116" height="58" rx="24" fill="#ffffff" stroke="#0b0b0b" strokeWidth="3" /><text x="186.0" y="46" textAnchor="middle" fontWeight="900" fontSize="26" fill="#0b0b0b">Hello!</text><rect x="262" y="18" width="138" height="58" rx="24" fill="#EDF70F" stroke="#0b0b0b" strokeWidth="3" /><text x="331.0" y="56" textAnchor="middle" fontWeight="900" fontSize="26" fill="#0b0b0b">Bonjour!</text><rect x="416" y="8" width="92" height="58" rx="24" fill="#ffffff" stroke="#0b0b0b" strokeWidth="3" /><text x="462.0" y="46" textAnchor="middle" fontWeight="900" fontSize="26" fill="#0b0b0b">مرحبا</text><g transform="translate(66 92) scale(.55)"><Kids /></g></>,
} as const;
export type SceneName = keyof typeof SCENES;

const sceneCls = 'block h-auto w-full rounded-[26px]';
export const Scene = ({ name }: { name: SceneName }) => <svg aria-hidden="true" viewBox="0 0 520 300" direction="ltr" className={sceneCls}>{SCENES[name]}</svg>;

/** Monday to Sunday with a ball on one weekday and one weekend day; the note under it says that the days are only an example. */
export const WeekScene = ({ days }: { days: string[] }) => (
  <svg aria-hidden="true" viewBox="0 0 520 300" className={sceneCls}>
    <rect width="520" height="300" fill="#e0f4db" />
    {days.map((d, i) => (
      <g key={d}>
        <rect x={19 + i * 70} y="70" width="62" height="160" rx="16" fill="#ffffff" stroke="#0b0b0b" strokeWidth="3" />
        <text x={50 + i * 70} y="106" textAnchor="middle" fontWeight="900" fontSize={d.length > 4 ? 14 : 21} fill="#0b0b0b">{d}</text>
      </g>
    ))}
    <Ball x={120} y={164} r={25} /><Ball x={400} y={164} r={25} />
  </svg>
);

/** The pitch with the ball's way to the goal; mirrored for Arabic, like the numbers on it. */
export const PassPitch = () => (
  <svg aria-hidden="true" viewBox="0 0 520 330" className="block h-auto w-full rtl:-scale-x-100"><rect width="520" height="330" fill="#7fd06f" /><path d="M0 0 H520 V66 H0 Z M0 132 H520 V198 H0 Z M0 264 H520 V330 H0 Z" fill="#8fd983" /><path d="M83 238 C 100 150 150 120 198 139 C 260 160 262 240 312 224 C 370 200 350 130 395 119" fill="none" stroke="#ffffff" strokeWidth="7" strokeDasharray="4 16" strokeLinecap="round" /><g transform="translate(424 14)"><path d="M0 64 V0 H84 V64" fill="none" stroke="#ffffff" strokeWidth="8" strokeLinejoin="round" /><path d="M14 4 V62 M28 4 V62 M42 4 V62 M56 4 V62 M70 4 V62 M4 16 H80 M4 32 H80 M4 48 H80" stroke="#ffffff" strokeWidth="2" /></g></svg>
);
