-- ─────────────────────────────────────────────────────────────────────────────
-- 0011 · Unified EN/BN search for the top bar and the bento launcher
-- One call returns divisions, districts, places, live charity campaigns and
-- encyclopedia pages, ranked by trigram word similarity. Works for Bangla
-- ("কুমিল্লা"), English ("Cumilla") and old spellings ("Comilla", "Jessore").
-- SECURITY INVOKER: every table's RLS still applies.
-- ─────────────────────────────────────────────────────────────────────────────

create or replace function public.search_all(q text, p_limit int default 20)
returns table (kind text, slug text, title_en text, title_bn text, subtitle_en text, subtitle_bn text, score real)
language sql stable
set search_path = ''
as $$
  with term as (select public.search_norm(q) as t)
  select * from (
    select 'division'::text, v.slug, v.name_en, v.name_bn, 'Division'::text, 'বিভাগ'::text,
           extensions.word_similarity(term.t, v.search_text)
      from public.divisions v, term
     where v.search_text operator(extensions.%>) term.t or v.search_text like '%' || term.t || '%'
    union all
    select 'district', d.slug, d.name_en, d.name_bn, dv.name_en || ' Division', dv.name_bn || ' বিভাগ',
           extensions.word_similarity(term.t, d.search_text)
      from public.districts d join public.divisions dv on dv.id = d.division_id, term
     where d.search_text operator(extensions.%>) term.t or d.search_text like '%' || term.t || '%'
    union all
    select 'place', p.slug, p.name_en, p.name_bn, d.name_en, d.name_bn,
           extensions.word_similarity(term.t, p.search_text) + case when p.kind = 'unesco' then 0.05 else 0 end
      from public.places p join public.districts d on d.id = p.district_id, term
     where p.is_published and (p.search_text operator(extensions.%>) term.t or p.search_text like '%' || term.t || '%')
    union all
    select 'campaign', c.slug, c.title_en, c.title_bn, c.organization_name, c.organization_name,
           extensions.word_similarity(term.t, c.search_text)
      from public.charity_campaigns c, term
     where c.status = 'active' and (c.search_text operator(extensions.%>) term.t or c.search_text like '%' || term.t || '%')
    union all
    select 'wiki', w.lang || ':' || w.page_title, case when w.lang = 'en' then w.title end,
           case when w.lang = 'bn' then w.title end, w.description, w.description,
           extensions.word_similarity(term.t, w.search_text)
      from public.wiki_politics_cache w, term
     where w.search_text operator(extensions.%>) term.t or w.search_text like '%' || term.t || '%'
  ) r (kind, slug, title_en, title_bn, subtitle_en, subtitle_bn, score)
  where char_length(btrim(coalesce(q, ''))) >= 2
  order by score desc, kind
  limit least(greatest(p_limit, 1), 50)
$$;
grant execute on function public.search_all(text, int) to anon, authenticated;
