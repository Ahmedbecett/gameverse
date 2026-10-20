import { cookies } from 'next/headers';
import { isLang, type Lang } from './i18n';

export type Prefs = { lang: Lang; theme: 'dark' | 'light' };

export async function prefs(): Promise<Prefs> {
  const store = await cookies();
  const langRaw = store.get('gv_lang')?.value;
  const themeRaw = store.get('gv_theme')?.value;
  return { lang: isLang(langRaw) ? langRaw : 'en', theme: themeRaw === 'light' ? 'light' : 'dark' };
}
