'use server';
import { z } from 'zod';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { safeNext } from '@/lib/auth';

export type SignInState = { step: 'email' | 'code'; email?: string; error?: string; ok?: string };

const Email = z.email();

export async function sendCode(_: SignInState, form: FormData): Promise<SignInState> {
  const locale = form.get('locale') === 'en' ? 'en' : 'bn';
  const parsed = Email.safeParse(String(form.get('email') ?? '').trim().toLowerCase());
  if (!parsed.success) return { step: 'email', error: locale === 'bn' ? 'সঠিক ইমেইল ঠিকানা লিখুন।' : 'Enter a valid email address.' };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({ email: parsed.data, options: { shouldCreateUser: true, data: { locale } } });
  if (error) return { step: 'email', email: parsed.data, error: error.message };
  return { step: 'code', email: parsed.data, ok: locale === 'bn' ? 'আপনার ইমেইলে ৬ সংখ্যার কোড পাঠানো হয়েছে।' : 'We emailed you a 6-digit code.' };
}

export async function verifyCode(_: SignInState, form: FormData): Promise<SignInState> {
  const locale = form.get('locale') === 'en' ? 'en' : 'bn';
  const email = String(form.get('email') ?? '');
  const token = String(form.get('token') ?? '').replace(/\D/g, '');
  if (token.length !== 6) return { step: 'code', email, error: locale === 'bn' ? '৬ সংখ্যার কোডটি লিখুন।' : 'Enter the 6-digit code.' };
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) return { step: 'code', email, error: locale === 'bn' ? 'কোডটি ভুল বা মেয়াদোত্তীর্ণ। আবার চেষ্টা করুন।' : 'That code is wrong or expired. Try again.' };
  redirect(safeNext(String(form.get('next') ?? ''), `/${locale}/me`));
}

export async function signOut(form: FormData) {
  const locale = form.get('locale') === 'en' ? 'en' : 'bn';
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(`/${locale}`);
}
