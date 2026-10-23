import type { Metadata } from 'next';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { site, langAlternates } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Terms of Use', description: 'GameVerse terms of use.', alternates: { canonical: '/terms', languages: langAlternates(`${site.url}/terms`) }, robots: { index: true, follow: true } };

const EN = [
  ['Original games', 'Games published by GameVerse Studio are our original work. You may play them free for personal use; redistribution or resale is not permitted.'],
  ['Third-party games', 'Downloadable titles remain the property of their developers and are offered under their own open-source licences. GameVerse links official release artifacts only and never re-hosts, modifies or re-distributes third-party binaries. If you believe a link or listing infringes your rights, contact ahmedbecetti41@gmail.com and we will act promptly.'],
  ['Community submissions', 'By submitting a build through the developer portal you confirm you own or are licensed for every asset inside it, and you grant GameVerse a non-exclusive right to host, scan, review and serve it while published. Submissions containing copyrighted material you do not control, cookie-accessing code or executables are rejected or removed.'],
  ['Acceptable use', 'No cheating our stats (play sessions, reviews, downloads), no abusive content in reviews or reports, no attempts to access the admin area without authorization. Violations lead to account removal.'],
  ['Advertising', 'Ads, when present, may be served by Google AdSense, Axiom, Perch, TinyAdz and clearly labelled owner-chosen sponsored placements. Sponsored placements are labelled, shown in the page flow rather than as popups, and separated from game controls and official download buttons. On main browsing pages they may be grouped in a large sponsored showcase before the main content; scrolling or the Continue link always lets you bypass it, and signing in, gameplay and downloads never require clicking an ad.'],
  ['Availability', 'The service is provided as-is without warranty. Features may change; paid promises are never made — every monetised programme is announced on /press before it opens.']
];
const AR = [
  ['الألعاب الأصلية', 'الألعاب المنشورة من GameVerse Studio عملنا الأصلي. لك لعبها مجاناً للاستخدام الشخصي؛ إعادة التوزيع أو البيع غير مسموحين.'],
  ['ألعاب الطرف الثالث', 'العناوين القابلة للتنزيل ملك مطوريها وتُتاح برخصها مفتوحة المصدر الخاصة. GameVerse يربط ملفات الإصدار الرسمية فقط ولا يستضيف ولا يعدّل ولا يعيد توزيع ثنائيات الغير إطلاقاً. إن رأيت رابطاً أو إدراجاً ينتهك حقوقك راسل ahmedbecetti41@gmail.com وسنتصرف فوراً.'],
  ['مساهمات المجتمع', 'بإرسالك بناءً عبر بوابة المطورين تؤكد أنك تملك أو مرخّص لكل أصل داخله، وتمنح GameVerse حقاً غير حصري في استضافته وفحصه ومراجعته وخدمته مدة نشره. المساهمات الحاوية مواد محمية لا تملكها، أو كوداً يقرأ الكوكيز، أو ملفات تنفيذية تُرفض أو تُزال.'],
  ['الاستخدام المقبول', 'لا غش في إحصاءاتنا (جلسات اللعب، التقييمات، التنزيلات)، لا محتوى مسيئاً في التقييمات أو البلاغات، ولا محاولة وصول لمنطقة المدير دون تخويل. المخالفات تؤدي لإزالة الحساب.'],
  ['الإعلانات', 'الإعلانات، عند وجودها، قد تُخدم من Google AdSense وAxiom وPerch وTinyAdz ومواضع إعلانية موسومة بوضوح يختارها مالك الموقع. المواضع الإعلانية موسومة وتظهر داخل تدفق الصفحة لا كنوافذ منبثقة، ومنفصلة عن أزرار التحكم في اللعب وأزرار التنزيل الرسمية. وفي صفحات التصفح الرئيسية قد تُجمع في قسم إعلاني كبير قبل المحتوى الرئيسي؛ ويمكنك دائماً تجاوزه بالتمرير أو زر المتابعة، ولا يتطلب تسجيل الدخول أو اللعب أو التنزيل النقر على أي إعلان.'],
  ['التوفر', 'الخدمة كما هي دون ضمان. قد تتغير المزايا؛ ولا نُطلق وعوداً مدفوعة أبداً — كل برنامج monetized يُعلن في /press قبل فتحه.']
];

export default async function Terms() {
  const { lang } = await prefs();
  const rows = lang === 'ar' ? AR : EN;
  return (
    <div className="mx-auto max-w-3xl px-4 py-10" style={{ lineHeight: 1.8 }}>
      <h1 className="text-3xl font-extrabold">{lang === 'ar' ? 'شروط الاستخدام' : 'Terms of Use'}</h1>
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
