/**
 * The lion from the club crest, very faint in club green, half off the edge of the screen behind the content
 * (website and app background, release 0.97.0). Decorative only: fixed behind the content, never catches clicks or
 * focus, hidden from screen readers, and left out in high-contrast mode (forced colours) and when printing.
 * Mirrored in right-to-left languages so it always sits at the far edge.
 */
export function LionWatermark({ opacity = 0.11 }: { opacity?: number }) {
  return (
    <div aria-hidden="true" data-watermark="lion" className="pointer-events-none fixed inset-0 -z-10 select-none overflow-hidden print:hidden forced-colors:hidden" style={{ opacity }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/lion-watermark.webp" alt="" width={1200} height={1190} decoding="async"
        className="absolute -bottom-[6vh] -end-[34vw] h-auto w-[105vw] max-w-none sm:-end-[22vw] sm:w-[80vw] md:-bottom-[10vh] md:-end-[14vw] md:w-[min(70vw,900px)]" />
    </div>
  );
}
