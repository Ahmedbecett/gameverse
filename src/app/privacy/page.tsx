import type { Metadata } from 'next';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { localizedAlternates, site } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Privacy Policy', description: 'How GameVerse handles your data.', alternates: await localizedAlternates('/privacy'), robots: { index: true, follow: true } };
}

const EN = [
  ['What we collect', 'Account data (Gmail address and display name) when you register with our email verification code sent via Brevo; favorites, reviews, play-session records (score and duration) and download-log entries you create; admin verification codes sent by email.'],
  ['What we do not collect', 'We do not sell data, we do not track you across other sites, and guests can browse, play browser games, and download official open-source titles without an account. We run no third-party analytics and zero third-party advertising networks: our traffic stats are strictly first-party pageview counts (path and approximate country) stored in our own database.'],
  ['Cookies', 'Only essential first-party cookies are used to keep sessions, language and theme preferences working. GameVerse is 100% ad-free — no advertising cookies, tracking pixels, pop-unders, or behavioral profiling scripts are loaded anywhere on the platform.'],
  ['Storage & security', 'Data is stored in an encrypted-at-rest managed PostgreSQL database; sessions are hashed server-side; secrets never reach the browser. Store and membership payments are processed directly via server-verified PayPal APIs with strict Content-Security-Policy headers on every route.'],
  ['Your rights', `You can delete your favorites, reviews and account at any time from your profile (the delete button removes your row and cascades your data). Public player profiles can be hidden with one switch. You can also download a complete JSON copy of everything we store about you from Settings (Export my data), and review or revoke your active login sessions from your profile page. Contact: ${site.contactEmail}.`]
];
const AR = [
  ['ما نجمعه', 'بيانات الحساب (بريد Gmail والاسم الظاهر) عند التسجيل عبر رمز تحقق بريدي يُرسل من Brevo؛ المفضلة والتقييمات وسجلات جلسات اللعب (النتيجة والمدة) وسجلات التنزيل التي تنشئها؛ ورموز تحقق المدير المرسلة بريدياً.'],
  ['ما لا نجمعه', 'لا نبيع البيانات، ولا نتتبعك عبر مواقع أخرى، ويمكن للزوار التصفح واللعب الفوري والتنزيل دون حساب. لا نستخدم أي تحليلات طرف ثالث ولا أي شبكات إعلانية على الإطلاق: إحصاءاتنا عدّادات مشاهدات داخلية فقط في قاعدة بياناتنا نحن.'],
  ['ملفات تعريف الارتباط (Cookies)', 'نستخدم فقط الكوكيز الأساسية الخاصة بالمنصة لحفظ الجلسة واللغة والمظهر. تعمل منصة GameVerse بدون إعلانات بنسبة 100% — لا توجد أي كوكيز إعلانية أو سكربتات تتبع أو نوافذ منبثقة في أي صفحة من صفحات المنصة.'],
  ['التخزين والأمان', 'تُخزَّن البيانات في قاعدة PostgreSQL مُدارة ومشفرة عند السكون؛ وتُبصم جلسات الدخول من جهة الخادم؛ ولا تصل الأسرار إلى المتصفح أبداً. وتُعالَج مدفوعات المتجر والعضويات مباشرة عبر واجهات PayPal الموثقة من الخادم مع ترويسات أمان صارمة.'],
  ['حقوقك', `يمكنك حذف مفضلتك وتقييماتك وحسابك في أي وقت من صفحة ملفك (زر الحذف يزيل صفك وتتبعه بياناتك تلقائياً). وملف اللاعب العام يمكن إخفاؤه بمفتاح واحد، ويمكن أيضاً تنزيل نسخة JSON كاملة لكل ما نخزنه عنك من الإعدادات (صدّر بياناتي)، ومراجعة جلسات دخولك النشطة وإلغاؤها من صفحة ملفك. للتواصل: ${site.contactEmail}.`]
];

export default async function Privacy() {
  const { lang } = await prefs();
  const rows = lang === 'ar' ? AR : EN;
  return (
    <div className="mx-auto max-w-3xl px-4 py-10" style={{ lineHeight: 1.8 }}>
      <h1 className="text-3xl font-extrabold">{lang === 'ar' ? 'سياسة الخصوصية' : 'Privacy Policy'}</h1>
      <p className="mut tiny">{lang === 'ar' ? 'آخر تحديث: 2026-12-06' : 'Last updated: 2026-12-06'}{!['en', 'ar'].includes(lang) ? ` — ${t(lang, 'legal_note')}` : ''}</p>
      {rows.map(([h, b], i) => (
        <div key={h}>
          <h2 className={`${i === 0 ? 'mt-6' : 'mt-4'} text-xl font-bold`}>{h}</h2>
          <p>{b}</p>
        </div>
      ))}
    </div>
  );
}
