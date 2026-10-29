import type { Metadata } from 'next';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { site, langAlternates } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Privacy Policy', description: 'How GameVerse handles your data.', alternates: { canonical: '/privacy', languages: langAlternates(`${site.url}/privacy`) }, robots: { index: true, follow: true } };

const EN = [
  ['What we collect', 'Account data (Gmail address and display name) when you register with our email verification code sent via Brevo; favorites, reviews, play-session records (score and duration) and download-log entries you create; admin verification codes sent by email.'],
  ['What we do not collect', 'We do not sell data, we do not track you across other sites, and guests can browse all public pages without an account. We run no third-party analytics: our traffic stats are first-party pageview counts (path and approximate country) stored on our own database.'],
  ['Cookies & consent (EEA/UK)', 'Required cookies keep sessions, language and theme working. If you visit from the European Economic Area or the UK, we ask for your consent before any advertising partner may use ad cookies (Google Consent Mode v2 for Google, and no ad script loads at all for our other partner until you accept): “Accept all” grants ad cookies, “Required only” keeps them denied and ads stay non-personalised. Your choice is stored for 180 days and can be changed by clearing the cookie or contacting us.'],
  ['Storage & security', 'Data is stored in an encrypted-at-rest managed Postgres database; sessions are hashed server-side; secrets never reach the browser. Advertising is optional and off unless the site owner turns it on: the only ad systems that can appear are Google AdSense (Google Consent Mode v2 applies) and, if the owner enables a network by name, Axiom, Perch or TinyAdz under their own policies. Third-party network tags (for example Adsterra-served banners) are never injected into a GameVerse page: they load only inside a dedicated same-origin frame with an opaque origin and no top-navigation, so such a tag can neither read your session nor redirect the tab you are on. At most one clearly labelled “Sponsored” partner card linking to a paid partner may appear next to the page content; it is a plain link with rel=sponsored, it opens only after you click it, and it never covers or gates the page. No ad script or ad frame ever loads on gameplay, login, account, admin, developer, offline or API pages. Ads are switched off entirely for visitors in the EEA/UK until you accept, and for the native Android shell. Any advertising network or destination you open may set its own cookies under its own policy.'],
  ['Your rights', 'You can delete your favorites, reviews and account at any time from your profile (the delete button removes your row and cascades your data). Public player profiles can be hidden with one switch. You can also download a complete JSON copy of everything we store about you from Settings (Export my data), and review or revoke your active login sessions from your profile page. Contact: ahmedbecetti41@gmail.com.']
];
const AR = [
  ['ما نجمعه', 'بيانات الحساب (بريد Gmail والاسم الظاهر) عند التسجيل عبر رمز تحقق بريدي يُرسل من Brevo؛ المفضلة والتقييمات وسجلات جلسات اللعب (النتيجة والمدة) وسجلات التنزيل التي تنشئها؛ ورموز تحقق المدير المرسلة بريدياً.'],
  ['ما لا نجمعه', 'لا نبيع البيانات، ولا نتتبعك عبر مواقع أخرى، ويمكن للزوار تصفح كل الصفحات العامة دون حساب. لا نستخدم أي تحليلات طرف ثالث: إحصاءاتنا عدّادات مشاهدات داخلية (المسار والدولة التقريبية) في قاعدة بياناتنا نحن.'],
  ['الكوكيز والموافقة (EEA/UK)', 'كوكيز ضرورية تُبقي الجلسة واللغة والمظهر تعمل. إن كنت زائراً من المنطقة الاقتصادية الأوروبية أو المملكة المتحدة نطلب موافقتك قبل أن يستعمل أي شريك إعلانات كوكيز الإعلانات (وضع موافقة Google v2 لغوغل، ولا يُحمَّل أي سكربت إعلاني لشريكنا الآخر قبل قبولك): «قبول الكل» يمنح كوكيز الإعلانات، و«الضروري فقط» يبقيها مرفوضة وتبقى الإعلانات غير مخصصة. اختيارك يُحفظ 180 يوماً ويمكن تغييره بمسح الكوكيز أو مراسلتنا.'],
  ['التخزين والأمان', 'البيانات في قاعدة Postgres مُدارة ومشفرة عند السكون؛ جلسات الدخول تُبصم server-side؛ والأسرار لا تصل للمتصفح أبداً. الإعلانات اختيارية ومعطّلة ما لم يفعّلها مالك الموقع: الأنظمة الإعلانية الوحيدة التي يمكن أن تظهر هي Google AdSense (مع تطبيق وضع الموافقة v2)، وإن فعّل المالك شبكة بالاسم: Axiom أو Perch أو TinyAdz وفق سياساتها. ولا تُحقن شيفرة أي شبكة إعلانية خارجية (مثل لافتات Adsterra) داخل صفحة GameVerse أبداً: بل تُحمَّل فقط داخل إطار مخصص بنفس النطاق بمنشأ معزول ومنع التنقّل العلوي، فلا تستطيع قراءة جلستك ولا تحويل التبويب الذي تتصفحه. وقد تظهر بطاقة «إعلان» واحدة موسومة بوضوح لشريك مدفوع بجوار محتوى الصفحة؛ وهي رابط عادي بوسم sponsored لا يفتح إلا بنقرك ولا يغطي الصفحة ولا يمنع الوصول إليها. ولا تُحمَّل أي شيفرة أو إطار إعلاني أبداً على صفحات اللعب أو الدخول أو الحساب أو الإدارة أو المطوّرين أو غير المتصل أو الـAPI. وتُعطَّل الإعلانات كلياً لزوار المنطقة الاقتصادية الأوروبية والمملكة المتحدة حتى تقبل، ولتطبيق أندرويد الأصلي. وقد تضع أي شبكة إعلانات أو وجهة تفتحها كوكيزها الخاصة وفق سياستها.'],
  ['حقوقك', 'يمكنك حذف مفضلتك وتقييماتك وحسابك في أي وقت من صفحة ملفك (زر الحذف يصفّ صفك وتتبعه بياناتك تلقائياً). وملف اللاعب العام يمكن إخفاؤه بمفتاح واحد، ويمكن أيضاً تنزيل نسخة JSON كاملة لكل ما نخزنه عنك من الإعدادات (صدّر بياناتي)، ومراجعة جلسات دخولك النشطة وإلغاؤها من صفحة ملفك. للتواصل: ahmedbecetti41@gmail.com.']
];

export default async function Privacy() {
  const { lang } = await prefs();
  const rows = lang === 'ar' ? AR : EN;
  return (
    <div className="mx-auto max-w-3xl px-4 py-10" style={{ lineHeight: 1.8 }}>
      <h1 className="text-3xl font-extrabold">{lang === 'ar' ? 'سياسة الخصوصية' : 'Privacy Policy'}</h1>
      <p className="mut tiny">{lang === 'ar' ? 'آخر تحديث: 2026-10-23' : 'Last updated: 2026-10-23'}{!['en', 'ar'].includes(lang) ? ` — ${t(lang, 'legal_note')}` : ''}</p>
      {rows.map(([h, b], i) => (
        <div key={h}>
          <h2 className={`${i === 0 ? 'mt-6' : 'mt-4'} text-xl font-bold`}>{h}</h2>
          <p>{b}</p>
        </div>
      ))}
    </div>
  );
}
