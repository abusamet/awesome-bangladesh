'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Copy, Share2, Upload, RotateCcw, Check, Loader2 } from 'lucide-react';
import { tx, countryName, type Locale } from '@/lib/i18n';
import { TEMPLATES, squad, buildCaption, hashtagsFor, locationLabel, type CardVolunteer, type FormatKey, type TemplateKey } from '@/lib/volunteer';
import { Button } from '@/components/ui/button';
import { Textarea, Input } from '@/components/ui/form';
import { cn } from '@/lib/utils';
import { track } from '@/lib/track';
import { drawCard, loadCardFonts, type Crop } from './render';
import { saveCard } from '@/app/[locale]/volunteer/studio/actions';

type Saved = { id: string; url: string; pageUrl: string; sig: string };

export function Studio({ locale, v, avatarUrl, site }: { locale: Locale; v: CardVolunteer; avatarUrl: string | null; site: string }) {
  const t = tx(locale);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [template, setTemplate] = useState<TemplateKey>(v.scope === 'abroad' ? 'global_bridge' : 'emerald_pride');
  const [format, setFormat] = useState<FormatKey>('post_1x1');
  const [cardLocale, setCardLocale] = useState<Locale>(locale);
  const [name, setName] = useState(locale === 'bn' ? v.displayNameBn || v.displayName : v.displayName);
  const [pledge, setPledge] = useState(v.pledge ?? '');
  const [photo, setPhoto] = useState<{ src: CanvasImageSource; w: number; h: number } | null>(null);
  const [photoFile, setPhotoFile] = useState<Blob | null>(null);
  const [crop, setCrop] = useState<Crop>({ zoom: 1, dx: 0, dy: 0 });
  const [qr, setQr] = useState<HTMLImageElement | null>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const [savedRaw, setSaved] = useState<Saved | null>(null);
  const [photoVersion, setPhotoVersion] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const cn_ = (c: string) => countryName(cardLocale, c);
  const pageUrl = `${site}/${cardLocale}/v/${v.memberId}`;
  const cardV = useMemo(() => ({ ...v, pledge }), [v, pledge]);
  const [caption, setCaption] = useState(() => buildCaption(cardV, cardLocale, `${pageUrl}?ref=${v.memberId}`, cn_));
  const hashtags = useMemo(() => hashtagsFor(v), [v]);

  useEffect(() => { setCaption(buildCaption(cardV, cardLocale, `${pageUrl}?ref=${v.memberId}`, (c) => countryName(cardLocale, c))); }, [cardV, cardLocale, pageUrl, v.memberId]);
  useEffect(() => { setName(cardLocale === 'bn' ? v.displayNameBn || v.displayName : v.displayName); }, [cardLocale, v.displayName, v.displayNameBn]);
  useEffect(() => { loadCardFonts().then(() => setFontsReady(true)); setCanNativeShare(typeof navigator !== 'undefined' && 'canShare' in navigator); }, []);
  useEffect(() => {
    QRCode.toDataURL(`${pageUrl}?ref=${v.memberId}&utm_source=qr&utm_medium=card`, { margin: 0, width: 320, color: { dark: '#0F172A', light: '#FFFFFF' } })
      .then((url) => { const img = new Image(); img.onload = () => setQr(img); img.src = url; });
  }, [pageUrl, v.memberId]);
  useEffect(() => {
    if (!avatarUrl) return;
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => { setPhoto((p) => p ?? { src: img, w: img.naturalWidth, h: img.naturalHeight }); setPhotoVersion((x) => x + 1); };
    img.src = avatarUrl;
  }, [avatarUrl]);

  const sq = squad(v.squadRole);
  const text = useMemo(() => {
    const where = locationLabel(v, cardLocale, cn_);
    const home = cardLocale === 'bn' ? v.homeDistrictBn : v.homeDistrictEn;
    return {
      topLabel: cardLocale === 'bn' ? 'আমি স্বেচ্ছাসেবক · অসাধারণ বাংলাদেশ' : "I'M A VOLUNTEER · AWESOME BANGLADESH",
      name, line: `${cardLocale === 'bn' ? sq.bn : sq.en} · ${where}`, pledge, memberId: v.memberId, verified: v.verified,
      footer: '#AwesomeBangladesh #AmiBangladesh', storyCta: cardLocale === 'bn' ? `আপনারটি বানান → ${site.replace(/^https?:\/\//, '')}/volunteer` : `Make yours → ${site.replace(/^https?:\/\//, '')}/volunteer`,
      sticker: cardLocale === 'bn' ? 'আমি আছি!' : "I'M IN!",
      route: `${v.city ?? ''} → ${home ?? (cardLocale === 'bn' ? 'বাংলাদেশ' : 'Bangladesh')}`, locale: cardLocale,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v, cardLocale, name, pledge, sq, site]);

  const render = useCallback(() => {
    if (!canvasRef.current) return;
    drawCard(canvasRef.current, { template, format, text, photo: photo?.src ?? null, photoSize: photo ? [photo.w, photo.h] : undefined, crop, qr });
  }, [template, format, text, photo, crop, qr]);
  useEffect(() => { render(); }, [render, fontsReady]);
  // A saved card only counts while the design it was saved from is unchanged.
  const sig = JSON.stringify([template, format, cardLocale, name, pledge, crop, photoVersion, !!qr]);
  const saved = savedRaw?.sig === sig ? savedRaw : null;

  // Drag to reposition the portrait inside its frame.
  const drag = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => { if (!photo) return; drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drag.current || !canvasRef.current) return;
    const ratio = canvasRef.current.width / canvasRef.current.getBoundingClientRect().width;
    const size = format === 'story_9x16' ? 560 : 420;
    const ddx = ((e.clientX - drag.current.x) * ratio) / size, ddy = ((e.clientY - drag.current.y) * ratio) / size;
    drag.current = { x: e.clientX, y: e.clientY };
    setCrop((c) => ({ ...c, dx: Math.max(-1.5, Math.min(1.5, c.dx + ddx)), dy: Math.max(-1.5, Math.min(1.5, c.dy + ddy)) }));
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) { setToast(t('Photo must be under 10 MB.', 'ছবি ১০ MB-এর কম হতে হবে।')); return; }
    try {
      const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
      // Re-encode client-side (drops EXIF incl. GPS) before it ever leaves the device.
      const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
      c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.88));
      setPhoto({ src: c, w: c.width, h: c.height }); setPhotoVersion((x) => x + 1); setPhotoFile(blob); setCrop({ zoom: 1, dx: 0, dy: 0 });
    } catch { setToast(t('That photo could not be read. Try a JPEG or PNG.', 'ছবিটি পড়া যায়নি। JPEG বা PNG দিন।')); }
  };

  const pngBlob = () => new Promise<Blob>((res, rej) => canvasRef.current!.toBlob((b) => (b ? res(b) : rej(new Error('png'))), 'image/png'));
  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(null), 3500); };

  const ensureSaved = async (): Promise<Saved | null> => {
    if (saved) return saved;
    setBusy('save');
    try {
      const fd = new FormData();
      fd.set('png', new File([await pngBlob()], 'card.png', { type: 'image/png' }));
      fd.set('template', template); fd.set('format', format); fd.set('locale', cardLocale); fd.set('caption', caption); fd.set('hashtags', JSON.stringify(hashtags));
      if (photoFile) fd.set('photo', new File([photoFile], 'portrait.jpg', { type: 'image/jpeg' }));
      const r = await saveCard(fd);
      if ('error' in r) { flash(t('Could not save the card: ', 'কার্ড সংরক্ষণ করা যায়নি: ') + r.error); return null; }
      const out = { ...r, sig };
      setSaved(out); setPhotoFile(null);
      return out;
    } finally { setBusy(null); }
  };

  const download = async () => {
    const s = await ensureSaved(); if (!s) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(await pngBlob());
    a.download = `AwesomeBangladesh-${v.memberId}-${format === 'post_1x1' ? '1x1' : '9x16'}.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    track('card_downloaded', { cardId: s.id, hashtags }); flash(t('Downloaded. Saved to your cards.', 'ডাউনলোড হয়েছে। আপনার কার্ডে সংরক্ষিত।'));
  };
  const copyCaption = async (silent = false) => {
    const s = await ensureSaved();
    await navigator.clipboard.writeText(caption).catch(() => undefined);
    track('caption_copied', { cardId: s?.id, hashtags });
    if (!silent) flash(t('Caption copied.', 'ক্যাপশন কপি হয়েছে।'));
  };
  const share = async (where: 'facebook' | 'x' | 'whatsapp' | 'native') => {
    const s = await ensureSaved(); if (!s) return;
    const url = `${s.pageUrl}?ref=${v.memberId}&utm_source=${where}&utm_medium=card`;
    if (where === 'native') {
      const file = new File([await pngBlob()], `AwesomeBangladesh-${v.memberId}.png`, { type: 'image/png' });
      const data: ShareData = navigator.canShare?.({ files: [file] }) ? { files: [file], text: caption } : { text: caption, url };
      try { await navigator.share(data); track('share_native', { cardId: s.id, hashtags }); } catch { /* user cancelled */ }
      return;
    }
    if (where === 'facebook') { await navigator.clipboard.writeText(caption).catch(() => undefined); flash(t('Caption copied, paste it in your post.', 'ক্যাপশন কপি হয়েছে, পোস্টে পেস্ট করুন।')); }
    const target = where === 'facebook' ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`
      : where === 'x' ? `https://x.com/intent/post?text=${encodeURIComponent(caption.replace(/\s*👉.*$/m, ''))}&url=${encodeURIComponent(url)}`
      : `https://wa.me/?text=${encodeURIComponent(`${caption}\n${url}`)}`;
    window.open(target, '_blank', 'noopener,noreferrer');
    track(where === 'x' ? 'share_x' : `share_${where}`, { cardId: s.id, hashtags });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="lg:sticky lg:top-20 lg:self-start">
        <div className={cn('mx-auto', format === 'story_9x16' ? 'max-w-[340px]' : 'max-w-[560px]')}>
          <canvas ref={canvasRef} data-testid="card-canvas" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={() => (drag.current = null)}
            className={cn('h-auto w-full touch-none rounded-2xl shadow-xl', photo && 'cursor-grab active:cursor-grabbing')} aria-label={t('Card preview', 'কার্ডের প্রিভিউ')} />
          {photo && <p className="mt-2 text-center text-xs text-ink/50">{t('Drag the photo to reposition it.', 'ছবি টেনে জায়গা ঠিক করুন।')}</p>}
        </div>
      </div>

      <div className="space-y-5">
        <section>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-ink/50">{t('Template', 'টেমপ্লেট')}</h2>
          <div className="grid grid-cols-4 gap-2">
            {TEMPLATES.map((tp) => (
              <button key={tp.key} type="button" onClick={() => setTemplate(tp.key)} aria-pressed={template === tp.key} data-testid={`tpl-${tp.key}`}
                className={cn('flex flex-col items-center gap-1 rounded-2xl p-1.5 text-[11px] font-semibold', template === tp.key && 'bg-emerald-50 ring-2 ring-emerald')}>
                <span className={cn('aspect-square w-full rounded-xl', tp.swatch)} />{t(tp.en, tp.bn)}
              </button>
            ))}
          </div>
        </section>
        <section className="grid grid-cols-2 gap-3">
          <div>
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-ink/50">{t('Format', 'আকার')}</h2>
            <div className="flex rounded-full bg-ink/5 p-1 text-sm font-semibold">
              {(['post_1x1', 'story_9x16'] as const).map((f) => (
                <button key={f} type="button" onClick={() => setFormat(f)} data-testid={`fmt-${f}`} className={cn('flex-1 rounded-full py-1.5', format === f && 'bg-white shadow-sm')}>{f === 'post_1x1' ? '1:1' : '9:16'}</button>
              ))}
            </div>
          </div>
          <div>
            <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-ink/50">{t('Card language', 'কার্ডের ভাষা')}</h2>
            <div className="flex rounded-full bg-ink/5 p-1 text-sm font-semibold">
              {(['bn', 'en'] as const).map((l) => (
                <button key={l} type="button" onClick={() => setCardLocale(l)} data-testid={`cardlang-${l}`} className={cn('flex-1 rounded-full py-1.5', cardLocale === l && 'bg-white shadow-sm')}>{l === 'bn' ? 'বাংলা' : 'English'}</button>
              ))}
            </div>
          </div>
        </section>
        <section className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-ink/50">{t('Photo', 'ছবি')}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full bg-emerald-50 px-4 text-sm font-semibold text-emerald-700">
              <Upload className="size-4" />{photo ? t('Change photo', 'ছবি বদলান') : t('Upload photo', 'ছবি দিন')}
              <input type="file" accept="image/*" className="sr-only" data-testid="studio-photo" onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
            {photo && <Button type="button" variant="ghost" size="sm" onClick={() => setCrop({ zoom: 1, dx: 0, dy: 0 })}><RotateCcw />{t('Reset', 'রিসেট')}</Button>}
          </div>
          {photo && (
            <label className="flex items-center gap-3 text-sm">{t('Zoom', 'জুম')}
              <input type="range" min={1} max={3} step={0.01} value={crop.zoom} onChange={(e) => setCrop((c) => ({ ...c, zoom: Number(e.target.value) }))} className="flex-1 accent-emerald" />
            </label>
          )}
        </section>
        <section className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-ink/50">{t('Text', 'লেখা')}</h2>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label={t('Name on card', 'কার্ডে নাম')} />
          <Textarea value={pledge} onChange={(e) => setPledge(e.target.value)} maxLength={280} aria-label={t('Pledge', 'অঙ্গীকার')} className="min-h-20" />
        </section>
        <section className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-ink/50">{t('Caption', 'ক্যাপশন')}</h2>
          <Textarea value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={2200} className="min-h-32 text-sm" data-testid="caption" />
        </section>
        <section className="grid grid-cols-2 gap-2">
          <Button type="button" onClick={download} disabled={!!busy || !fontsReady} className="col-span-2" size="lg" data-testid="download-png">
            {busy ? <Loader2 className="animate-spin" /> : <Download />}{t('Download HD PNG', 'HD PNG ডাউনলোড')}
          </Button>
          <Button type="button" variant="outline" onClick={() => copyCaption()} disabled={!!busy} data-testid="copy-caption"><Copy />{t('Copy caption', 'ক্যাপশন কপি')}</Button>
          <Button type="button" variant="outline" onClick={() => share('whatsapp')} disabled={!!busy} data-testid="share-whatsapp">WhatsApp</Button>
          <Button type="button" variant="outline" onClick={() => share('facebook')} disabled={!!busy} data-testid="share-facebook">Facebook</Button>
          <Button type="button" variant="outline" onClick={() => share('x')} disabled={!!busy} data-testid="share-x">X</Button>
          {canNativeShare && <Button type="button" variant="soft" onClick={() => share('native')} disabled={!!busy} className="col-span-2" data-testid="share-native"><Share2 />{t('More · Instagram · Stories', 'আরও · ইনস্টাগ্রাম · স্টোরি')}</Button>}
        </section>
        {saved && <p className="flex items-center gap-2 text-sm text-emerald-700" data-testid="card-saved"><Check className="size-4" />{t('Saved. Your public card page:', 'সংরক্ষিত। আপনার পাবলিক কার্ড পেজ:')} <a href={saved.pageUrl} className="truncate underline">{saved.pageUrl.replace(/^https?:\/\//, '')}</a></p>}
      </div>
      {toast && <div role="status" className="fixed inset-x-0 bottom-24 z-50 mx-auto w-fit rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white shadow-lg lg:bottom-8">{toast}</div>}
    </div>
  );
}
