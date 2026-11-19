import { cookies, headers } from 'next/headers';
import { isLang, type Lang } from './i18n';

export type Prefs = { lang: Lang; theme: 'dark' | 'light' };

export async function prefs(): Promise<Prefs> {
  const store = await cookies();
  /* Middleware resolves ?lang=xx into this header so the very first response
     is already in the requested locale (the Set-Cookie arrives afterwards). */
  const headerLang = (await headers()).get('x-gv-lang');
  const cookieLang = store.get('gv_lang')?.value;
  const raw = isLang(headerLang) ? headerLang : isLang(cookieLang) ? cookieLang : 'en';
  const themeRaw = store.get('gv_theme')?.value;
  return { lang: raw, theme: themeRaw === 'light' ? 'light' : 'dark' };
}
