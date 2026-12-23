import { getTranslations } from 'next-intl/server';
import { CoachReply } from '@/components/CoachReply';
import type { StaffAnswer } from '@/lib/coachReplies';

/** One upcoming event: the signed-in coach's or admin's own I'm in / Maybe / Can't, and which coaches and staff are in. */
export async function MyAnswer({ kind, eventId, me, staff }: { kind: 'practice' | 'match' | 'event'; eventId: string; me: string; staff: StaffAnswer[] }) {
  const tr = await getTranslations('coachReply');
  const names = staff.filter((x) => x.answer === 'yes' && x.name).map((x) => x.name);
  return (
    <div className="grid gap-1.5 border-t border-line pt-3" data-my-answer={eventId}>
      <p className="text-xs font-bold text-muted">{tr('title')}</p>
      <CoachReply kind={kind} eventId={eventId} mine={staff.find((x) => x.profileId === me)?.answer ?? null}
        labels={{ yes: tr('yes'), maybe: tr('maybe'), no: tr('no'), group: tr('group'), saved: tr('saved'), closed: tr('closed'), error: tr('error'), notInstalled: tr('notInstalled') }} />
      {names.length ? <p className="text-xs text-muted" data-staff-in>{tr('staffIn')}: <bdi className="font-semibold text-fg">{names.join(', ')}</bdi></p> : null}
    </div>
  );
}
