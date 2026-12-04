import Image from 'next/image';
import { localized, type Locale } from '@afrofoot/i18n';
import { Link } from '@/i18n/routing';
import { cover, type Post } from '@/lib/news';

/**
 * A news card. variant "lead": the home page's large first story (taller picture, bigger title, a "Latest" badge);
 * "side": a smaller horizontal card beside it (picture at the start, text link); default: the news list's card.
 */
export function NewsCard({ post, index, locale, date, readMore, variant, badge }: {
  post: Post; index: number; locale: Locale; date: string; readMore: string; variant?: 'lead' | 'side'; badge?: string;
}) {
  const img = cover(post, index);
  // the first card of a page is usually the largest thing on a phone screen: load it at once
  const first = index % 9 === 0;
  const title = localized(post.title, post.translations, locale, 'title');
  const lead = variant === 'lead';
  const side = variant === 'side';
  const sizes = side ? '160px' : lead ? '(min-width: 768px) 60vw, 100vw' : '(min-width: 768px) 33vw, 100vw';
  const excerpt = post.excerpt ? localized(post.excerpt, post.translations, locale, 'excerpt') : null;
  return (
    <article className={`group overflow-hidden rounded-card border border-line bg-raised shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl motion-reduce:transition-none ${side ? 'grid grid-cols-[7.5rem_minmax(0,1fr)] sm:grid-cols-[10rem_minmax(0,1fr)]' : 'flex flex-col'}`} data-news-card={variant ?? 'card'}>
      <Link href={`/news/${post.slug}`} className={`relative block overflow-hidden ${side ? 'min-h-40' : lead ? 'aspect-[16/10] md:aspect-auto md:h-80' : 'aspect-[16/9]'}`} tabIndex={-1} aria-hidden>
        {img.poster ? (
          // a published poster: whole, over a blurred copy of itself (never cropped); the copy is tiny, it is blurred anyway
          <>
            <Image src={img.src} alt="" fill sizes="64px" quality={40} priority={first} className="scale-110 object-cover opacity-70 blur-xl" />
            <Image src={img.src} alt="" fill sizes={sizes} priority={first} className="object-contain drop-shadow-2xl transition duration-500 group-hover:scale-105 motion-reduce:transition-none" data-card-poster />
          </>
        ) : <Image src={img.src} alt="" fill sizes={sizes} priority={first} className="object-cover transition duration-500 group-hover:scale-105 motion-reduce:transition-none" />}
      </Link>
      <div className={`flex flex-1 flex-col ${side ? 'p-4 sm:p-5' : lead ? 'p-5 md:p-6' : 'p-5'}`}>
        {lead && badge ? <span className="mb-2 w-fit rounded-full bg-accent/15 px-3 py-0.5 text-xs font-extrabold text-pitch">{badge}</span> : null}
        <time className="text-sm text-muted" dateTime={post.published_at}>{date}</time>
        <h3 dir="auto" className={`mt-1 font-display font-extrabold leading-snug ${lead ? 'text-2xl md:text-3xl md:font-black' : side ? 'text-lg' : 'text-xl'}`}>{title}</h3>
        {excerpt ? <p dir="auto" className={`mt-2 text-muted ${side ? 'line-clamp-2 text-sm' : lead ? 'line-clamp-3 md:text-lg' : 'line-clamp-3'}`}>{excerpt}</p> : null}
        {side ? (
          <Link href={`/news/${post.slug}`} className="mt-3 inline-flex w-fit items-center gap-1.5 font-display font-bold text-pitch hover:gap-2.5">
            {readMore} <span aria-hidden className="rtl:rotate-180">→</span>
          </Link>
        ) : (
          <Link href={`/news/${post.slug}`} className="mt-5 inline-flex w-fit items-center gap-2 rounded-full bg-accent px-5 py-2 font-display font-bold text-on-accent transition hover:brightness-110 hover:gap-3">
            {readMore} <span aria-hidden className="rtl:rotate-180">→</span>
          </Link>
        )}
      </div>
    </article>
  );
}
