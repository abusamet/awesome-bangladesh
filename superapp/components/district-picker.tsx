'use client';
import { useState } from 'react';
import { tx, type Locale } from '@/lib/i18n';
import { divisions, districts } from '@/data/bangladesh-geo';
import { Field, Select } from '@/components/ui/form';

/** Division → district cascade. Submits `division` and `district` slugs. */
export function DistrictPicker({ locale, defaultDivision = '', defaultDistrict = '', required = true, names = { division: 'division', district: 'district' }, error, allowAny = false }:
  { locale: Locale; defaultDivision?: string; defaultDistrict?: string; required?: boolean; names?: { division: string; district: string }; error?: string; allowAny?: boolean }) {
  const t = tx(locale);
  const [div, setDiv] = useState(defaultDivision || districts.find((d) => d.slug === defaultDistrict)?.division || '');
  const list = districts.filter((d) => !div || d.division === div).sort((a, b) => (locale === 'bn' ? a.nameBn.localeCompare(b.nameBn, 'bn') : a.nameEn.localeCompare(b.nameEn)));
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={t('Division', 'বিভাগ')} htmlFor={names.division}>
        <Select id={names.division} name={names.division} value={div} onChange={(e) => setDiv(e.target.value)} required={required && !allowAny} data-testid="pick-division">
          <option value="">{allowAny ? t('All divisions', 'সব বিভাগ') : t('Choose division', 'বিভাগ বেছে নিন')}</option>
          {divisions.map((d) => <option key={d.slug} value={d.slug}>{t(d.nameEn, d.nameBn)}</option>)}
        </Select>
      </Field>
      <Field label={t('District', 'জেলা')} htmlFor={names.district}>
        <Select key={div} id={names.district} name={names.district} defaultValue={list.some((d) => d.slug === defaultDistrict) ? defaultDistrict : ''} required={required} data-testid="pick-district"
          aria-invalid={!!error}>
          <option value="">{allowAny ? t('All districts', 'সব জেলা') : t('Choose district', 'জেলা বেছে নিন')}</option>
          {list.map((d) => <option key={d.slug} value={d.slug}>{t(d.nameEn, d.nameBn)}</option>)}
        </Select>
        {error && <p className="mt-1 text-xs font-medium text-crimson-700">{error}</p>}
      </Field>
    </div>
  );
}
