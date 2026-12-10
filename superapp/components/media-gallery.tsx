import { ImageOff, ExternalLink } from 'lucide-react';
import { tx, pick, type Locale } from '@/lib/i18n';
import type { Media } from '@/lib/data';

export function MediaGallery({ locale, media, subjectEn, commonsQuery }: { locale: Locale; media: Media[]; subjectEn: string; commonsQuery?: string }) {
  const t = tx(locale);
  if (!media.length) {
    return (
      <div className="bento flex flex-col items-start gap-2 p-5 text-sm text-ink/65">
        <ImageOff className="size-5 text-ink/40" />
        <p>{t('No licensed photos have been imported for this place yet.', 'এই স্থানের লাইসেন্সকৃত ছবি এখনো যুক্ত হয়নি।')}</p>
        <a className="inline-flex items-center gap-1 font-semibold text-emerald-700 underline" target="_blank" rel="noreferrer"
          href={`https://commons.wikimedia.org/w/index.php?search=${encodeURIComponent(commonsQuery ?? subjectEn)}&title=Special:MediaSearch&type=image`}>
          {t('Browse free photos on Wikimedia Commons', 'উইকিমিডিয়া কমন্সে বিনামূল্যের ছবি দেখুন')}<ExternalLink className="size-3.5" />
        </a>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
      {media.map((m, i) => (
        <figure key={m.id} className={i === 0 ? 'col-span-2 row-span-2' : ''}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={m.webp_url!} alt={pick(locale, m.alt_en, m.alt_bn)} loading={i === 0 ? 'eager' : 'lazy'} width={m.output_width ?? undefined} height={m.output_height ?? undefined}
            style={{ background: m.dominant_color ?? '#e5e7eb' }} className="aspect-[4/3] w-full rounded-2xl object-cover" />
          <figcaption className="mt-1 text-[11px] text-ink/55">
            <a href={m.source_page_url} target="_blank" rel="noreferrer" className="hover:underline">{m.attribution_text ?? m.license_name}</a>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
