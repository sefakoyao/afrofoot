'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Link } from '@/i18n/routing';

/**
 * A link between the junior pages that keeps the utm_source of the ad the visitor came from: the "Register your
 * interest" form reads it from the address, also after a look at the page for parents.
 */
export function SourceLink({ href, current, className, children }: { href: string; current?: boolean; className: string; children: ReactNode }) {
  const [source, setSource] = useState('');
  useEffect(() => { setSource(new URLSearchParams(window.location.search).get('utm_source') ?? ''); }, []);
  const [path, hash] = href.split('#');
  const to = `${path}${source ? `${path!.includes('?') ? '&' : '?'}utm_source=${encodeURIComponent(source)}` : ''}${hash ? `#${hash}` : ''}`;
  return <Link href={to} aria-current={current ? 'page' : undefined} className={`${className} focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#25791a]`}>{children}</Link>;
}
