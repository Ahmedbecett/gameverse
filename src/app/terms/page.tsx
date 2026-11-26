import type { Metadata } from 'next';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { localizedAlternates } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Terms of Use', description: 'GameVerse terms of use.', alternates: await localizedAlternates('/terms'), robots: { index: true, follow: true } };
}

const EN = [
  ['Original games', 'Games published by GameVerse Studio are our original work. You may play them free for personal use; redistribution or resale is not permitted.'],
  ['Third-party games', 'Downloadable titles remain the property of their developers and are offered under their own open-source licences. GameVerse links official release artifacts only and never re-hosts, modifies or re-distributes third-party binaries. If you believe a link or listing infringes your rights, contact ahmedbecetti41@gmail.com and we will act promptly.'],
  ['Community submissions', 'By submitting a build through the developer portal you confirm you own or are licensed for every asset inside it, and you grant GameVerse a non-exclusive right to host, scan, review and serve it while published. Submissions containing copyrighted material you do not control, cookie-accessing code or executables are rejected or removed.'],
  ['Acceptable use', 'No cheating our stats (play sessions, reviews, downloads), no abusive content in reviews or reports, no attempts to access the admin area without authorization. Violations lead to account removal.'],
  ['Advertising', 'Advertising is optional and off unless the site owner enables it. When enabled, ads may be served by Google AdSense and — only if the owner whitelists them by name — by Axiom, Perch or TinyAdz, each under its own policy. Third-party network tags run only inside an isolated sandboxed frame that cannot access your account, your session or the page you are on; AdSense and a third-party tag never appear on the same page unless the owner explicitly enables mixed mode. At most one clearly labelled “Sponsored” partner card may also appear next to the content; it is a plain link that opens only when you click it. Ads never appear on gameplay, login, account, admin, developer, offline or API pages, never cover or block the page, and nothing on GameVerse — signing in, playing or downloading — ever requires clicking an ad.'],
  ['Availability', 'The service is provided as-is without warranty. Features may change; paid promises are never made — every monetised programme is announced on /press before it opens.']
];
const AR = [
  ['الألعاب الأصلية', 'الألعاب المنشورة من GameVerse Studio عملنا الأصلي. لك لعبها مجاناً للاستخدام الشخصي؛ إعادة التوزيع أو البيع غير مسموحين.'],
  ['ألعاب الطرف الثالث', 'العناوين القابلة للتنزيل ملك مطوريها وتُتاح برخصها مفتوحة المصدر الخاصة. GameVerse يربط ملفات الإصدار الرسمية فقط ولا يستضيف ولا يعدّل ولا يعيد توزيع ثنائيات الغير إطلاقاً. إن رأيت رابطاً أو إدراجاً ينتهك حقوقك راسل ahmedbecetti41@gmail.com وسنتصرف فوراً.'],
  ['مساهمات المجتمع', 'بإرسالك بناءً عبر بوابة المطورين تؤكد أنك تملك أو مرخّص لكل أصل داخله، وتمنح GameVerse حقاً غير حصري في استضافته وفحصه ومراجعته وخدمته مدة نشره. المساهمات الحاوية مواد محمية لا تملكها، أو كوداً يقرأ الكوكيز، أو ملفات تنفيذية تُرفض أو تُزال.'],
  ['الاستخدام المقبول', 'لا غش في إحصاءاتنا (جلسات اللعب، التقييمات، التنزيلات)، لا محتوى مسيئاً في التقييمات أو البلاغات، ولا محاولة وصول لمنطقة المدير دون تخويل. المخالفات تؤدي لإزالة الحساب.'],
  ['الإعلانات', 'الإعلانات اختيارية ومعطّلة ما لم يفعّلها مالك الموقع. وعند تفعيلها قد تُخدم من Google AdSense، وإن سمّى المالك شبكة بالذات: Axiom أو Perch أو TinyAdz، كلٌّ وفق سياسته. وتعمل شيفرة الشبكات الخارجية فقط داخل إطار معزول ومقيّد لا يستطيع الوصول إلى حسابك أو جلستك أو الصفحة التي تتصفحها؛ ولا يظهر AdSense مع شيفرة شبكة خارجية في الصفحة نفسها إلا إذا فعّل المالك الوضع المختلط صراحة. وقد تظهر بطاقة «إعلان» واحدة موسومة بوضوح بجوار المحتوى؛ وهي رابط عادي لا يفتح إلا بنقرك. لا تظهر الإعلانات أبداً على صفحات اللعب أو الدخول أو الحساب أو الإدارة أو المطوّرين أو غير المتصل أو الـAPI، ولا تغطي الصفحة أو تمنعها، ولا يتطلب أي شيء في GameVerse — لا الدخول ولا اللعب ولا التنزيل — النقر على إعلان.'],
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
