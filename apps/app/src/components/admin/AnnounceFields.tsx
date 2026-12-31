'use client';

import { startTransition, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { uploadAnnouncePicture } from '@/app/actions/media';
import { shrink } from '@/components/media/MediaFilesPicker';

/** The shirt number typed by the admin (empty: the number on record). Emptied when another player is chosen, so a number never follows to the wrong player. */
export function ShirtNumberInput({ value, placeholder, className }: { value: string; placeholder: string; className: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    // capture: before the preview reads the form
    const onChange = (e: Event) => { if ((e.target as HTMLInputElement).name === 'player' && ref.current) ref.current.value = ''; };
    form.addEventListener('change', onChange, true);
    return () => form.removeEventListener('change', onChange, true);
  }, []);
  return <input ref={ref} name="shirt" inputMode="numeric" pattern="\d{1,2}" maxLength={2} autoComplete="off" dir="ltr" defaultValue={value} placeholder={placeholder} className={className} data-announce-shirt />;
}

/**
 * Upload a picture on Player announcement itself: shrunk in the browser, saved in the media library for these kinds (and
 * the chosen player), then chosen on the poster as soon as the page lists it (`listed`: the pictures shown now).
 */
export function PictureUpload({ field, kinds, listed, labels }: { field: 'photo' | 'bg'; kinds: string[]; listed: string[]; labels: { button: string; busy: string; hint: string; errors: Record<string, string> } }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<{ busy?: boolean; error?: string; choose?: string }>({});
  useEffect(() => {
    if (!state.choose) return;
    const radio = Array.from(input.current?.form?.querySelectorAll<HTMLInputElement>(`input[type=radio][name=${field}]`) ?? []).find((r) => r.value === `media:${state.choose}`);
    if (radio) { radio.click(); setState({}); }
  }, [state.choose, listed, field]);
  const upload = async (file: File) => {
    setState({ busy: true });
    const form = input.current!.form!, player = String(new FormData(form).get('player') ?? ''), role = String(new FormData(form).get('role') ?? '');
    const fd = new FormData();
    try { fd.set('files', await shrink(file)); } catch { setState({ error: 'm_type' }); return; }
    for (const k of kinds) fd.append('kinds', k);
    if (field === 'photo' && role !== 'staff' && /^[0-9a-f-]{36}$/.test(player)) fd.set('player_id', player);
    try {
      const r = await uploadAnnouncePicture(fd);
      if ('error' in r) { setState({ error: r.error }); return; }
      setState({ busy: true, choose: r.path });
      startTransition(() => router.refresh());
    } catch { setState({ error: 'm_error' }); }
  };
  return (
    <div className="grid gap-1.5" data-picture-upload={field}>
      <label className={`inline-flex min-h-11 w-fit items-center gap-2 rounded-full border-2 border-fg px-5 font-display text-sm font-bold focus-within:ring-2 focus-within:ring-accent ${state.busy ? 'opacity-60' : 'cursor-pointer hover:border-accent'}`}>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4" /></svg>
        <span aria-live="polite">{state.busy ? labels.busy : labels.button}</span>
        {/* no name: the file itself never goes along with the poster's form */}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" disabled={state.busy} className="sr-only"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void upload(f); }} />
      </label>
      {state.error ? <p role="alert" className="text-sm font-semibold text-danger" data-picture-error={state.error}>{labels.errors[state.error] ?? labels.errors.m_error}</p> : null}
      <span className="text-xs font-normal text-muted">{labels.hint}</span>
    </div>
  );
}
