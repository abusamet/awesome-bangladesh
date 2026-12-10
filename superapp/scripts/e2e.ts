/*
 * End-to-end run of every module against `next dev` (or `next start`) + local Supabase.
 *   npx supabase start   # then: npm run dev   (PAYMENTS_TEST_MODE=true in .env.local)
 *   npm run test:e2e
 * Three fresh users: A (volunteer, traveller, donor), B (blood donor, organiser, reporter), C (admin).
 */
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import { BASE, signIn, check, type Page } from './e2e-lib.ts';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const { chromium } = createRequire(import.meta.url)('playwright');
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const run = Date.now().toString(36);
const DHAKA = { latitude: 23.7104, longitude: 90.4074 };

const browser = await chromium.launch();
const errors: string[] = [];
async function newUser(): Promise<{ ctx: any; page: Page }> {
  const ctx = await browser.newContext({ acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write', 'geolocation'], geolocation: DHAKA });
  for (const h of ['https://wa.me/**', 'https://www.facebook.com/**', 'https://x.com/**', 'https://api.whatsapp.com/**']) await ctx.route(h, (r: any) => r.fulfill({ body: 'stub' }));
  const page = await ctx.newPage();
  page.on('pageerror', (e: Error) => errors.push(`${page.url()}: ${e.message}`));
  return { ctx, page };
}
const section = (s: string) => console.log(`\n▸ ${s}`);

// ── 1. Every page renders in both languages ──────────────────────────────────
section('Pages render (EN + BN)');
const pages = ['', '/volunteer', '/volunteer/wall', '/explore', '/explore/sylhet', '/explore/sylhet/sylhet', '/places/sundarbans', '/heritage', '/plan', '/wiki', '/civic',
  '/community', '/blood', '/help', '/give', '/zakat', '/lost-found', '/more', '/sign-in'];
for (const l of ['en', 'bn']) for (const p of pages) {
  const r = await fetch(`${BASE}/${l}${p}`);
  if (r.status !== 200) throw new Error(`✗ ${l}${p} → ${r.status}`);
}
check(true, `${pages.length * 2} pages returned 200`);
check((await fetch(`${BASE}/en/lost-found/00000000-0000-0000-0000-000000000000`)).status === 404, 'unknown post → 404');
const s = await (await fetch(`${BASE}/api/search?q=sundar&locale=en`)).json();
check(JSON.stringify(s).includes('sundarbans'), 'unified search finds the Sundarbans');

const A = await newUser(), B = await newUser(), C = await newUser();
const emailA = `a-${run}@example.com`, emailB = `b-${run}@example.com`, emailC = `c-${run}@example.com`;

// ── 2. Volunteer + Card Studio ───────────────────────────────────────────────
section('Volunteer registration and Card Studio');
let page = A.page;
await signIn(page, emailA, 'en', '/en/volunteer/join');
check(page.url().includes('/volunteer/join'), 'signed in with emailed code, back on the join form');
await page.getByTestId('pick-division').selectOption('sylhet');
await page.getByTestId('pick-district').selectOption('sylhet');
await page.getByTestId('role-heritage_guardian').check();
await page.getByTestId('display-name').fill('Rahim Uddin');
await page.getByTestId('display-name-bn').fill('রহিম উদ্দিন');
await page.getByTestId('pledge').fill('I will protect the tea gardens and heritage of Sylhet.');
await page.getByTestId('full-name').fill('Rahim Uddin Ahmed');
await page.getByTestId('phone').fill('+8801712345678');
await page.getByTestId('join-submit').click();
await page.waitForURL(/studio/, { timeout: 20000 });
const mid = (await page.getByTestId('member-id').textContent())?.trim() ?? '';
check(/^ABD-\d{4}-[A-Z0-9]{6}$/.test(mid), `Member ID issued: ${mid}`);
await page.waitForTimeout(1200);
let dl = page.waitForEvent('download');
await page.getByTestId('download-png').click();
check((await dl).suggestedFilename().endsWith('.png'), 'HD PNG (1:1) downloaded');
await page.getByTestId('card-saved').waitFor();
await page.getByTestId('copy-caption').click();
const clip = await page.evaluate(() => navigator.clipboard.readText());
check(clip.includes('#AwesomeBangladesh') && clip.includes('#AmiBangladesh'), 'caption copied with both hashtags');
const pop = page.waitForEvent('popup');
await page.getByTestId('share-whatsapp').click();
await (await pop).close();
check(true, 'WhatsApp share opened');
await page.getByTestId('fmt-story_9x16').click();
await page.getByTestId('tpl-golden_bengal').click();
await page.waitForTimeout(600);
dl = page.waitForEvent('download');
await page.getByTestId('download-png').click();
check((await dl).suggestedFilename().endsWith('9x16.png'), 'story PNG (9:16, Golden Bengal) downloaded');
await page.goto(`${BASE}/en/v/${mid}`);
check((await page.locator('meta[property="og:image"]').getAttribute('content'))?.includes('photo-cards'), 'public card page shares the stored PNG as og:image');
await page.goto(`${BASE}/bn/volunteer/wall?q=${mid}`);
check(await page.getByTestId(`wall-${mid}`).isVisible(), 'volunteer appears on the Wall');

// ── 3. Tour planner ──────────────────────────────────────────────────────────
section('Smart Tour Planner');
await page.goto(`${BASE}/en/plan`);
await page.getByTestId('plan-place-sundarbans').click();
await page.getByTestId('plan-place-sajek-valley').click();
check(/৳|BDT|Tk/.test((await page.getByTestId('plan-total').textContent()) ?? ''), 'live BDT/USD estimate shown');
check(await page.getByTestId('plan-permits').isVisible(), 'permit alert for Sajek (CHT) / Sundarbans');
await page.getByTestId('plan-save').click();
await page.waitForURL(/\/plan\/[0-9a-f-]{36}/, { timeout: 20000 });
check(await page.getByTestId('trip-day-1').isVisible(), 'saved trip has a day-by-day plan');
await page.getByTestId('trip-share').click();
await page.getByTestId('trip-share-url').waitFor();
const shareUrl = await page.getByTestId('trip-share-url').getAttribute('href');
const anon = await newUser();
await anon.page.goto(shareUrl!);
check(await anon.page.getByTestId('trip-title').isVisible(), 'shared trip link opens for a signed-out visitor');

// ── 4. Blood donors + private relay ──────────────────────────────────────────
section('Blood donors and private contact relay');
page = B.page;
await signIn(page, emailB, 'en', '/en/blood');
await page.getByTestId('donor-name').fill(`Karim ${run}`);
await page.getByTestId('donor-group').selectOption('O+');
await page.getByTestId('pick-division').last().selectOption('dhaka');
await page.getByTestId('pick-district').last().selectOption('dhaka');
await page.getByTestId('donor-save').click();
await page.waitForLoadState('networkidle');
page = A.page;
await page.goto(`${BASE}/en/blood?group=O%2B&district=dhaka`);
await page.getByTestId('blood-results').getByText(`Karim ${run}`).waitFor();
check(!(await page.content()).includes('+880'), 'no donor phone numbers on the page');
const { data: bd } = await admin.from('blood_donors').select('id').eq('display_name', `Karim ${run}`).single();
await page.getByTestId(`relay-${bd!.id}`).click();
await page.locator('dialog[open]').getByTestId('relay-message').fill(`Need O+ blood at Dhaka Medical tonight (${run}).`);
await page.locator('dialog[open]').getByTestId('relay-contact-input').fill('01811111111');
await page.locator('dialog[open]').getByTestId('relay-send').click();
await page.getByText(/sent|পাঠানো/i).first().waitFor();
check(true, 'private request sent');
page = B.page;
await page.goto(`${BASE}/en/me`);
await page.getByTestId('relay-incoming').getByText(run).waitFor();
await page.getByTestId('relay-accept').first().click();
await page.getByTestId('relay-contact').first().waitFor();
check((await page.getByTestId('relay-contact').first().textContent())?.includes('01811111111'), 'donor accepted and now sees the requester’s contact');

// ── 5. Community ─────────────────────────────────────────────────────────────
section('Community feed');
page = A.page;
await page.goto(`${BASE}/en/community`);
await page.getByTestId('post-district').selectOption('dhaka');
await page.getByTestId('post-title').fill(`Clean-up at Hatirjheel ${run}`);
await page.getByTestId('post-body').fill('Join us this Friday morning with gloves and bags.');
await page.getByTestId('post-submit').click();
await page.waitForURL(/\/community\/[0-9a-f-]{36}/, { timeout: 15000 }).catch(() => {});
if (!/\/community\/[0-9a-f-]{36}/.test(page.url())) { await page.goto(`${BASE}/en/community`); await page.getByText(`Clean-up at Hatirjheel ${run}`).click(); await page.waitForURL(/\/community\/[0-9a-f-]{36}/); }
const postUrl = page.url();
check(true, 'post published');
await B.page.goto(postUrl);
await B.page.getByTestId('reply-body').fill('Count me in!');
await B.page.getByTestId('reply-submit').click();
await B.page.getByText('Count me in!').waitFor();
check(true, 'another member replied');

// ── 6. Admin, Give, Zakat ────────────────────────────────────────────────────
section('Admin, charity campaigns, test payments, Zakat');
page = C.page;
await signIn(page, emailC, 'en', '/en/me');
const { data: cu } = await admin.from('profiles').select('id').eq('id', (await admin.auth.admin.listUsers({ perPage: 1000 })).data.users.find((u) => u.email === emailC)!.id).single();
const { error: re } = await admin.from('profiles').update({ role: 'admin' }).eq('id', cu!.id);
if (re) throw re;
await page.goto(`${BASE}/en/admin?tab=nisab`);
await page.getByTestId('nisab-gold').fill('17460');
await page.getByTestId('nisab-silver').fill('275');
await page.getByTestId('nisab-save').click();
await page.getByTestId('admin-ok').waitFor();
check(true, 'admin saved a nisab rate');

page = B.page;
await page.goto(`${BASE}/en/give/new`);
await page.fill('#org', 'Sylhet Flood Relief Trust');
await page.fill('#ngoab', '1234');
await page.fill('#ten', `Winter Zakat fund ${run}`);
await page.fill('#tbn', `শীতকালীন যাকাত তহবিল ${run}`);
await page.fill('#sen', 'Blankets and food for families in need across Sylhet.');
await page.fill('#sbn', 'সিলেটে অসহায় পরিবারের জন্য কম্বল ও খাবার।');
await page.selectOption('#cat', 'zakat_fund');
await page.fill('#goal', '500000');
await page.getByTestId('campaign-submit').click();
await page.getByTestId('campaign-submitted').waitFor({ timeout: 15000 });
const slug = page.url().split('/give/')[1].split('?')[0];
check(true, `campaign submitted for review (${slug})`);
check((await fetch(`${BASE}/en/give`).then((r) => r.text())).includes(slug) === false, 'unverified campaign is not listed publicly');

page = C.page;
await page.goto(`${BASE}/en/admin?tab=campaigns`);
await page.getByTestId(`review-campaign-${slug}`).getByTestId('campaign-activate').click();
await page.getByTestId('admin-ok').waitFor();
check(true, 'admin verified NGOAB number and activated the campaign');

page = A.page;
await page.goto(`${BASE}/en/zakat`);
await page.getByTestId('z-cash').fill('500000');
await page.getByTestId('z-gold').fill('2');
check(((await page.getByTestId('zakat-status').textContent()) ?? '').includes('above nisab'), 'calculator says Zakat is due');
const due = (await page.getByTestId('zakat-due').textContent()) ?? '';
// 500,000 + 2 bhori × 11.664 g × 17,460 = 907,306.56 → 2.5% = 22,682.66
check(/22,68[23]/.test(due), `2.5% Zakat computed correctly: ${due}`);
await page.getByTestId(`zakat-give-${slug}`).click();
await page.waitForURL(new RegExp(`/give/${slug}`));
check((await page.getByTestId('donate-amount').inputValue()) === '22683', 'amount carried to the pledge form');
check(await page.getByTestId('donate-zakat').isChecked(), 'marked as Zakat');
for (const m of ['bkash', 'nagad', 'sslcommerz']) check((await page.getByTestId(`pay-${m}`).count()) === 0, `${m} hidden until its API keys are set`);
await page.getByTestId('pay-test').click();
await page.getByTestId('donate-submit').click();
await page.waitForURL(/\/pay\/test\//);
await page.getByTestId('test-approve').click();
await page.getByTestId('donation-thanks').waitFor();
check(((await page.getByTestId('campaign-raised').textContent()) ?? '').includes('22,683'), 'raised total updated after settlement');
check(((await page.getByTestId('supporters').textContent()) ?? '').includes('Zakat'), 'supporter list shows the Zakat gift');
// Guest donation that the gateway declines.
await anon.page.goto(`${BASE}/en/give/${slug}`);
await anon.page.getByTestId('donate-amount').fill('500');
await anon.page.getByTestId('pay-test').click();
await anon.page.getByTestId('donate-submit').click();
await anon.page.waitForURL(/\/pay\/test\//);
await anon.page.getByTestId('test-decline').click();
await anon.page.getByTestId('donation-failed').waitFor();
check(((await anon.page.getByTestId('campaign-raised').textContent()) ?? '').includes('22,683'), 'declined guest payment did not change the total');

// ── 7. Lost & Found ──────────────────────────────────────────────────────────
section('Lost & Found');
const jpg = await sharp({ create: { width: 640, height: 480, channels: 3, background: '#006A4E' } }).jpeg().toBuffer();
page = B.page;
await page.goto(`${BASE}/en/lost-found/report?kind=found`);
await page.getByTestId('lf-category').selectOption('phone');
await page.getByTestId('lf-title').fill(`Black Samsung phone ${run}`);
await page.getByTestId('lf-desc').fill('Found on the Sadarghat launch terminal, blue cover, cracked corner.');
await page.getByTestId('pick-division').selectOption('dhaka');
await page.getByTestId('pick-district').selectOption('dhaka');
await page.getByTestId('lf-locate').click();
await page.getByTestId('lf-loc-msg').getByText('Location added').waitFor();
await page.getByTestId('lf-photo').setInputFiles({ name: 'phone.jpg', mimeType: 'image/jpeg', buffer: jpg });
await page.getByTestId('lf-phone').fill('01712345678');
await page.getByTestId('lf-submit').click();
await page.getByTestId('lf-posted').waitFor({ timeout: 20000 });
const lfUrl = page.url().split('?')[0];
const lfId = lfUrl.split('/').pop()!;
check(await page.getByTestId('lf-photo-view').isVisible(), 'found item posted with a private, signed photo URL');
check(!(await page.content()).includes('01712345678') && (await page.content()).includes('•'), 'only a masked number is shown');
await anon.page.goto(`${BASE}/en/lost-found?q=Samsung`);
check(await anon.page.getByTestId(`lf-item-${lfId}`).isVisible(), 'search finds it on the board');
await anon.page.goto(`${BASE}/en/lost-found`);
await anon.page.context().grantPermissions(['geolocation']);
await anon.page.getByTestId('near-me').click();
await anon.page.waitForURL(/lat=/);
check(await anon.page.getByTestId(`lf-item-${lfId}`).isVisible(), '“Near me” (10 km) finds it');
check(await anon.page.getByTestId('live-indicator').isVisible(), 'board shows the live indicator');
await A.page.goto(lfUrl);
await A.page.getByTestId(`relay-${lfId}`).click();
await A.page.locator('dialog[open]').getByTestId('relay-message').fill('I think this is mine. The lock screen is a photo of a cat.');
await A.page.locator('dialog[open]').getByTestId('relay-send').click();
await A.page.getByText(/sent|পাঠানো/i).first().waitFor();
check(true, 'owner sent a private claim');
// NID needs moderation.
await page.goto(`${BASE}/en/lost-found/report?kind=lost`);
await page.getByTestId('lf-category').selectOption('nid_card');
check((await page.getByTestId('lf-photo').count()) === 0, 'no photo upload offered for an NID');
await page.getByTestId('lf-title').fill(`Lost NID near Farmgate ${run}`);
await page.getByTestId('lf-desc').fill('Lost my national ID card near Farmgate bus stand.');
await page.getByTestId('pick-division').selectOption('dhaka');
await page.getByTestId('pick-district').selectOption('dhaka');
await page.fill('#lf-last4', '7a9c');
await page.getByTestId('lf-phone').fill('01712345678');
await page.getByTestId('lf-submit').click();
await page.getByTestId('lf-posted').waitFor({ timeout: 20000 });
const nidId = page.url().split('?')[0].split('/').pop()!;
check(((await page.getByTestId('lf-status').textContent()) ?? '').includes('review'), 'NID post waits for review');
check((await fetch(`${BASE}/en/lost-found/${nidId}`)).status === 404, 'hidden from the public until approved');
await C.page.goto(`${BASE}/en/admin?tab=lostfound`);
check(((await C.page.getByTestId(`review-lf-${nidId}`).textContent()) ?? '').includes('7A9C'), 'moderator sees the private last-4 digits');
await C.page.getByTestId(`review-lf-${nidId}`).getByTestId('lf-approve').click();
await C.page.getByTestId('admin-ok').waitFor();
check((await fetch(`${BASE}/en/lost-found/${nidId}`)).status === 200, 'approved NID post is public');
await page.goto(lfUrl);
await page.getByTestId('lf-reunited').click();
await page.waitForLoadState('networkidle');
check(((await page.getByTestId('lf-status').textContent()) ?? '').includes('Reunited'), 'reporter marked the phone reunited');

// ── 8. Moderation of people and posts ────────────────────────────────────────
section('Moderation');
await C.page.goto(`${BASE}/en/admin?tab=posts`);
await C.page.locator(`[data-testid="post-row-${postUrl.split('/').pop()}"]`).getByTestId('post-hide').click();
await C.page.getByTestId('admin-ok').waitFor();
check(!(await fetch(`${BASE}/en/community`).then((r) => r.text())).includes(`Clean-up at Hatirjheel ${run}`), 'hidden post left the public feed');
await C.page.goto(`${BASE}/en/admin?tab=volunteers&q=${mid}`);
await C.page.getByTestId(`vol-row-${mid}`).getByTestId('vol-suspend').click();
await C.page.getByTestId('admin-ok').waitFor();
await anon.page.goto(`${BASE}/bn/volunteer/wall?q=${mid}`);
check((await anon.page.getByTestId(`wall-${mid}`).count()) === 0, 'suspended volunteer removed from the Wall');

// ── 9. Help & SOS, language toggle ───────────────────────────────────────────
section('Help, SOS and language');
await anon.page.goto(`${BASE}/bn`);
for (const n of ['999', '333', '109', '16263']) check(await anon.page.locator(`a[href="tel:${n}"]`).first().count() > 0, `SOS bar dials ${n}`);
check(((await anon.page.locator('html').getAttribute('lang')) ?? '') === 'bn', 'Bangla page has lang="bn"');

await browser.close();
if (errors.length) { console.log('\nBrowser errors:\n' + errors.join('\n')); process.exit(1); }
console.log('\nAll end-to-end checks passed.');
