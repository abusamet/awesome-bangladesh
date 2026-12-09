import { ShieldAlert } from 'lucide-react';
import { tx, bdt, usd, numberFmt, dateFmt, type Locale } from '@/lib/i18n';
import { CHT_DISTRICTS, CHT_NOTE } from '@/lib/trip';

export type TripRow = { id: string; title: string; start_date: string; end_date: string; day_count: number; travelers: number; tier: string; is_foreign_visitor: boolean; budget_bdt: number; budget_usd: number; usd_bdt_rate: number; permit_alerts: Array<{ place: string; en: string; bn: string }>; is_public: boolean; share_slug: string | null; season: string };
export type StopRow = { id: string; day_number: number; position: number; title: string; transport_mode: string | null; lodging_bdt: number; food_bdt: number; transport_bdt: number; activity_bdt: number; notes: string | null; district: { slug: string } | null };

export function TripSummary({ locale, trip, stops }: { locale: Locale; trip: TripRow; stops: StopRow[] }) {
  const t = tx(locale);
  const cht = trip.is_foreign_visitor && stops.some((s) => s.district && CHT_DISTRICTS.includes(s.district.slug));
  return (
    <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
      <div>
        <h1 className="text-3xl font-extrabold" data-testid="trip-title">{trip.title}</h1>
        <p className="text-ink/60">{dateFmt(locale, trip.start_date)} – {dateFmt(locale, trip.end_date)} · {t(`${trip.day_count} days · ${trip.travelers} travellers`, `${numberFmt(locale, trip.day_count)} দিন · ${numberFmt(locale, trip.travelers)} জন`)} · {trip.tier}</p>
        {(trip.permit_alerts.length > 0 || cht) && (
          <div className="mt-3 space-y-1 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900" data-testid="trip-permits">
            <p className="flex items-center gap-1.5 font-bold"><ShieldAlert className="size-4" />{t('Permits needed', 'অনুমতি প্রয়োজন')}</p>
            {trip.permit_alerts.map((a) => <p key={a.place}>{t(a.en, a.bn)}</p>)}
            {cht && <p>{t(CHT_NOTE.en, CHT_NOTE.bn)}</p>}
          </div>
        )}
      </div>
      <div className="rounded-3xl bg-ink p-5 text-white" data-testid="trip-budget">
        <p className="text-sm text-white/60">{t('Budget', 'বাজেট')}</p>
        <p className="text-3xl font-black">{bdt(locale, Number(trip.budget_bdt))}</p>
        <p className="text-white/75">≈ {usd(locale, Number(trip.budget_usd))} <span className="text-xs">(1 USD = ৳{Number(trip.usd_bdt_rate).toFixed(2)})</span></p>
      </div>
    </div>
  );
}

export function DayList({ locale, trip, stops, actions }: { locale: Locale; trip: TripRow; stops: StopRow[]; actions?: (s: StopRow) => React.ReactNode }) {
  const t = tx(locale);
  const days = Array.from({ length: trip.day_count }, (_, i) => i + 1);
  return (
    <ol className="space-y-4">
      {days.map((d) => {
        const ds = stops.filter((s) => s.day_number === d).sort((a, b) => a.position - b.position);
        const total = ds.reduce((a, s) => a + Number(s.lodging_bdt) + Number(s.food_bdt) + Number(s.transport_bdt) + Number(s.activity_bdt), 0);
        return (
          <li key={d} className="bento p-4" data-testid={`trip-day-${d}`}>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-bold">{t(`Day ${d}`, `দিন ${numberFmt(locale, d)}`)} · <span className="font-normal text-ink/55">{dateFmt(locale, new Date(new Date(trip.start_date).getTime() + (d - 1) * 864e5), { weekday: 'long', day: 'numeric', month: 'short' })}</span></h3>
              <span className="font-bold">{bdt(locale, total)}</span>
            </div>
            {ds.length === 0 ? <p className="text-sm text-ink/50">{t('Nothing planned yet.', 'এখনো কিছু পরিকল্পনা নেই।')}</p> : (
              <ul className="divide-y divide-ink/5">
                {ds.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <span><strong>{s.title}</strong>{s.transport_mode && <span className="text-ink/55"> · {s.transport_mode}</span>}{s.notes && <span className="text-ink/55"> · {s.notes}</span>}</span>
                    <span className="flex items-center gap-3 text-ink/60">
                      <span>{t('Stay', 'থাকা')} {bdt(locale, Number(s.lodging_bdt))} · {t('Food', 'খাবার')} {bdt(locale, Number(s.food_bdt))} · {t('Travel', 'যাতায়াত')} {bdt(locale, Number(s.transport_bdt))} · {t('Tickets', 'টিকিট')} {bdt(locale, Number(s.activity_bdt))}</span>
                      {actions?.(s)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
