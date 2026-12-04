import type { Sponsor } from '@/lib/sponsors';
import { sponsorLogo } from '@/lib/sponsors';

/** A sponsor's logo (or its name when there is none), linked to its website in a new tab when it has one. */
export function SponsorLogo({ s, className = 'h-10 w-auto', label }: { s: Sponsor; className?: string; label?: string }) {
  const src = sponsorLogo(s.logo_path);
  // eslint-disable-next-line @next/next/no-img-element
  const body = src ? <img src={src} alt={s.name} className={`${className} object-contain`} /> : <span className="font-display text-xl font-extrabold text-black"><bdi>{s.name}</bdi></span>;
  return s.website_url
    ? <a href={s.website_url} target="_blank" rel="noopener sponsored" aria-label={label ?? s.name} className="inline-flex items-center hover:opacity-80" data-sponsor-link>{body}</a>
    : body;
}
