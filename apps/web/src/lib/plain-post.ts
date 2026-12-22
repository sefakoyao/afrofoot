/**
 * Article texts as the website shows them: no emojis, and the "fancy" bold/italic letters people paste from social media
 * (they are symbols no web font can draw) as ordinary letters, so everything is in the site's own typeface.
 * Only the display changes: the saved article and the social media posts keep theirs.
 */
const ONE = '(?:\\p{RI}\\p{RI}|(?![©®™])\\p{Extended_Pictographic}(?:\\uFE0F|\\p{EMod}|[\\u{E0020}-\\u{E007F}])*(?:\\u200D\\p{Extended_Pictographic}(?:\\uFE0F|\\p{EMod})*)*)';
const BOLD_ONLY_EMOJI = new RegExp(`\\*\\*(?:\\s*${ONE})+\\s*\\*\\*`, 'gu');
const RUN = new RegExp(`[ \\t]*${ONE}(?:[ \\t]*${ONE})*[ \\t]*`, 'gu');

export function plainPost(text: string): string {
  return text
    .replace(/[\u210E\u{1D400}-\u{1D7FF}]/gu, (c) => c.normalize('NFKC'))
    .replace(/([#*0-9])\uFE0F?\u20E3/gu, '$1')
    .replace(BOLD_ONLY_EMOJI, '')
    .replace(RUN, (m, at: number, all: string) => {
      const before = all[at - 1] ?? '\n', after = all[at + m.length] ?? '\n';
      // nothing at the start or end of a line, inside brackets or bold, or before a punctuation mark; else one space
      return /[\n(*]/.test(before) || /[\n).,!?:;،؟]/.test(after) ? '' : ' ';
    })
    .replace(/\uFE0F/g, '')
    .replace(/\(\)/g, '')
    .replace(/^#+[ \t]*$/gm, '')
    .trim();
}
