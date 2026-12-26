import 'server-only';
import { getMessages } from 'next-intl/server';
import type { DrillText, Ui } from '@/components/training/DrillView';

/** Texts for the training planner's client components (the namespaces "train" and "drills" are not sent to every page). */
export async function trainingTexts(ids?: readonly string[]): Promise<{ ui: Ui; texts: Record<string, DrillText> }> {
  const m = (await getMessages()) as unknown as { train: Ui; drills: Record<string, DrillText> };
  return { ui: m.train, texts: ids ? Object.fromEntries(ids.map((id) => [id, m.drills[id]!])) : m.drills };
}
