'use client';

import { useState } from 'react';

/** Copy the TASO player ID (for forms that ask for it), with a short "Copied" note. */
export function CopyId({ id, label, done }: { id: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" data-copy-taso
      onClick={() => { void navigator.clipboard?.writeText(id).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }); }}
      className="inline-flex min-h-10 items-center rounded-full border-2 border-fg px-4 text-sm font-bold hover:bg-fg hover:text-raised">
      <span aria-live="polite">{copied ? done : label}</span>
    </button>
  );
}
