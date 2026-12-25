import fairHousing from '../../../skills/fair-housing-review.md?raw';
import followUp from '../../../skills/follow-up.md?raw';
import leadQuestions from '../../../skills/lead-questions.md?raw';
import listingCopy from '../../../skills/listing-copy.md?raw';
import noteToTasks from '../../../skills/note-to-tasks.md?raw';

export interface Skill { name: string; version: string; text: string }
function load(raw: string): Skill {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(raw)!;
  const get = (k: string) => new RegExp(`^${k}: (.+)$`, 'm').exec(m[1]!)![1]!.trim();
  return { name: get('name'), version: get('version'), text: m[2]!.trim() };
}
export const SKILLS = {
  'fair-housing-review': load(fairHousing), 'follow-up': load(followUp), 'listing-copy': load(listingCopy), 'note-to-tasks': load(noteToTasks),
};
export type SkillName = keyof typeof SKILLS;

/** Shown to her word for word; no model involved. */
export const LEAD_QUESTIONS = Object.fromEntries(load(leadQuestions).text.split(/^## /m).slice(1).map(b => {
  const [title, ...lines] = b.trim().split('\n');
  return [title!.toLowerCase(), lines.filter(l => l.startsWith('- ')).map(l => l.slice(2))];
})) as Record<'buyer' | 'seller', string[]>;
