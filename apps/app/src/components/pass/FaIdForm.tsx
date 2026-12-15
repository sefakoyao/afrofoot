import { setFaId } from '@/app/actions/player-records';

/**
 * Admins type or change a player's FA ID (migration 0101): the number in TASO, Joukkue → Pelaajat. Empty and Save
 * removes it. A compact form for the Player records list and the player's pass page.
 */
export function FaIdForm({ id, value, back, labels, compact = false }: { id: string; value: string | null; back: string; labels: { label: string; save: string; placeholder: string }; compact?: boolean }) {
  return (
    <form action={setFaId} id={`fa-${id}`} className={`flex flex-wrap items-center gap-2 ${compact ? '' : 'scroll-mt-24'}`} data-fa-form={id}>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="back" value={back} />
      <label className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-muted">{labels.label}
        <input name="fa_id" defaultValue={value ?? ''} inputMode="numeric" pattern="[0-9 ]{5,12}" maxLength={12} placeholder={labels.placeholder} dir="ltr"
          className={`min-h-9 rounded-control border border-line bg-raised px-2 font-mono text-sm font-bold normal-case tracking-normal text-fg tabular-nums ${compact ? 'w-32' : 'w-40'}`} data-fa-input /></label>
      <button className="min-h-9 rounded-full border-2 border-fg px-3 text-sm font-bold hover:bg-fg hover:text-raised" data-fa-save>{labels.save}</button>
    </form>
  );
}
