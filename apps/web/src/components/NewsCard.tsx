import Image from 'next/image';
import { localized, type Locale } from '@afrofoot/i18n';
import { Link } from '@/i18n/routing';
import { cover, type Post } from '@/lib/news';

export function NewsCard({ post, index, locale, date, readMore }: { post: Post; index: number; locale: Locale; date: string; readMore: string }) {
  const img = cover(post, index);
  // the first card of a page is usually the largest thing on a phone screen: load it at once
  const first = index % 9 === 0;
  const title = localized(post.title, post.translations, locale, 'title');
  const excerpt = post.excerpt ? localized(post.excerpt, post.translations, locale, 'excerpt') : null;
  return (
    <article className="group flex flex-col overflow-hidden rounded-card border border-line bg-raised shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl motion-reduce:transition-none">
      <Link href={`/news/${post.slug}`} className="relative block aspect-[16/9] overflow-hidden" tabIndex={-1} aria-hidden>
        {img.poster ? (
          // a published poster: whole, over a blurred copy of itself (never cropped); the copy is tiny, it is blurred anyway
          <>
            <Image src={img.src} alt="" fill sizes="64px" quality={40} priority={first} className="scale-110 object-cover opacity-70 blur-xl" />
            <Image src={img.src} alt="" fill sizes="(min-width: 768px) 33vw, 100vw" priority={first} className="object-contain drop-shadow-2xl transition duration-500 group-hover:scale-105 motion-reduce:transition-none" data-card-poster />
          </>
        ) : <Image src={img.src} alt="" fill sizes="(min-width: 768px) 33vw, 100vw" priority={first} className="object-cover transition duration-500 group-hover:scale-105 motion-reduce:transition-none" />}
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <time className="text-sm text-muted" dateTime={post.published_at}>{date}</time>
        <h3 dir="auto" className="mt-1 font-display text-xl font-extrabold leading-snug">{title}</h3>
        {excerpt ? <p dir="auto" className="mt-2 line-clamp-3 text-muted">{excerpt}</p> : null}
        <Link href={`/news/${post.slug}`} className="mt-5 inline-flex w-fit items-center gap-2 rounded-full bg-accent px-5 py-2 font-display font-bold text-on-accent transition hover:brightness-110 hover:gap-3">
          {readMore} <span aria-hidden className="rtl:rotate-180">→</span>
        </Link>
      </div>
    </article>
  );
}
