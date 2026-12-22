import Image from 'next/image';
import { localized, type Locale } from '@afrofoot/i18n';
import { Link } from '@/i18n/routing';
import { cover, type Post } from '@/lib/news';

/** The news page (release 0.131.0, design "Front page"): the newest story large at the top, the others as tall posters. */
type Item = { post: Post; index: number; locale: Locale; date: string };

/** A picture in the posters' 4:5 shape, always whole: a photo of another shape stands on a blurred copy of itself. */
function Tall({ post, index, sizes, priority }: Pick<Item, 'post' | 'index'> & { sizes: string; priority: boolean }) {
  const { src } = cover(post, index);
  return (
    <span className="relative block aspect-[4/5] overflow-hidden rounded-[20px] bg-ink-950 shadow-lg" data-news-picture>
      <Image src={src} alt="" fill sizes="64px" className="scale-125 object-cover opacity-70 blur-xl" />
      <Image src={src} alt="" fill sizes={sizes} priority={priority} className="object-contain transition duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100" />
    </span>
  );
}

export function NewsLead({ post, index, locale, date, labels }: Item & { labels: { news: string; latest: string; readMore: string } }) {
  // hashtags at the end are for social media; the saved text keeps them
  const intro = post.excerpt ? localized(post.excerpt, post.translations, locale, 'excerpt').replace(/(\s*#[^\s#]*)+\s*(…|\.{3})?$/u, '') : '';
  return (
    <section className="bg-ink-950 text-white" data-news-lead>
      <div className="mx-auto grid max-w-6xl gap-x-12 gap-y-5 px-4 py-7 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:py-12 lg:grid-cols-[380px_minmax(0,1fr)]">
        <h1 className="font-display text-3xl font-black text-accent md:col-start-2 md:self-end md:text-2xl">{labels.news}</h1>
        <Link href={`/news/${post.slug}`} className="group block md:col-start-1 md:row-span-2 md:row-start-1 md:self-center" tabIndex={-1} aria-hidden>
          <Tall post={post} index={index} sizes="(min-width: 768px) 380px, 100vw" priority />
        </Link>
        <div className="md:col-start-2 md:self-start">
          <span className="inline-block rounded-full bg-gold px-3.5 py-1 text-sm font-extrabold text-ink-950">{labels.latest}</span>
          <time className="mt-4 block text-sm text-white/80" dateTime={post.published_at}>{date}</time>
          <h2 dir="auto" className="mt-2 text-balance font-display text-4xl font-black leading-[1.1] lg:text-5xl">{localized(post.title, post.translations, locale, 'title')}</h2>
          {intro ? <p dir="auto" className="mt-4 line-clamp-5 max-w-xl text-lg text-white/85">{intro}</p> : null}
          <Link href={`/news/${post.slug}`} className="mt-6 inline-flex min-h-12 w-fit items-center gap-2 rounded-full bg-accent px-6 py-2.5 font-display font-bold text-on-accent hover:brightness-110">
            {labels.readMore} <span aria-hidden className="rtl:rotate-180">→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

/** One post in the list: the whole card is the link. */
export function NewsPoster({ post, index, locale, date, priority }: Item & { priority: boolean }) {
  return (
    <article data-news-card>
      <Link href={`/news/${post.slug}`} className="group block rounded-[20px] outline-none focus-visible:ring-4 focus-visible:ring-accent focus-visible:ring-offset-4">
        <Tall post={post} index={index} sizes="(min-width: 1152px) 270px, (min-width: 768px) 25vw, 50vw" priority={priority} />
        <time className="mt-3 block text-sm text-muted" dateTime={post.published_at}>{date}</time>
        <h3 dir="auto" className="mt-1 text-balance break-words font-display font-extrabold leading-snug group-hover:text-pitch lg:text-lg lg:leading-snug">{localized(post.title, post.translations, locale, 'title')}</h3>
      </Link>
    </article>
  );
}
