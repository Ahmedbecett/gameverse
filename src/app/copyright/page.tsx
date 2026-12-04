import type { Metadata } from 'next';
import Link from 'next/link';
import { prefs } from '@/lib/prefs';
import { t } from '@/lib/i18n';
import { site } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Intellectual Property Policy', alternates: { canonical: '/copyright' } };

/* IP / rights policy required by the owner spec (§8): originals owned by the studio,
   third-party games property of their developers, official links only, takedown contact. */
export default async function CopyrightPage() {
  const { lang } = await prefs();
  const H = ({ children }: { children: React.ReactNode }) => <h2 className="mt-8 text-lg font-bold">{children}</h2>;
  const P = ({ children }: { children: React.ReactNode }) => <p className="mut mt-2" style={{ lineHeight: 1.8 }}>{children}</p>;
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-extrabold">{t(lang, 'copyright_title')}</h1>
      {lang === 'ar' ? (
        <>
          <H>الألعاب الأصلية</H>
          <P>جميع الألعاب الأصلية (GameVerse Originals) مطوّرة داخلياً في استوديونا، ونملك كامل حقوقها: الكود والفن والموسيقى والعلامات. تُنشر داخل المنصة فقط ولا تُعاد استضافتها في أي موقع آخر دون إذن كتابي.</P>
          <H>ألعاب الطرف الثالث</H>
          <P>كل لعبة طرف ثالث تبقى ملكاً لمطوّرها أو ناشرها. وجود لعبة على متجر أو موقع لا يمنحنا أي حق في نسخها أو إعادة استضافتها. ندمج ألعاب الطرف الثالث فقط عبر تضمين رسمي مرخّص أو روابط المتاجر الرسمية (Google Play، Steam، GOG)، ونسجّل الناشر وإثبات الإذن لكل لعبة في لوحة الإدارة.</P>
          <H>ملفات التنزيل</H>
          <P>روابط التنزيل تقود إلى صفحة الإصدار الرسمية للمطوّر. لا نستضيف مثبتات الطرف الثالث على خوادمنا إلا بترخيص صريح (مثل ألعاب مفتوحة المصدر برخص تسمح بالتوزيع)، ونعرض الترخيص والمصدر وحالة الرابط في صفحة كل لعبة.</P>
          <H>العلامات والأغلفة</H>
          <P>صور الأغلفة والعلامات التجارية المذكورة تعود لأصحابها، وتُستخدم هنا للتعريف فقط. الأغلفة الأصلية من إنتاجنا أو بتوليد فني موثّق للألعاب الأصلية.</P>
          <H>الإبلاغ وإزالة المحتوى</H>
          <P>إن كنت صاحب حق وترى محتوى يمس حقوقك، راسلنا عبر <Link className="navlink" href="/support">مركز المساعدة</Link> أو مباشرة على {site.contactEmail} وسنتصرف خلال مهلة معقولة. سياسة الشركاء كاملة في <Link className="navlink" href="/partners">صفحة الشركاء</Link>.</P>
        </>
      ) : lang === 'fr' ? (
        <>
          <H>Jeux originaux</H>
          <P>Tous les originaux GameVerse sont développés en interne ; nous possédons code, art, musique et marques. Ils sont publiés sur la plateforme uniquement, jamais ré-hébergés ailleurs sans accord écrit.</P>
          <H>Jeux tiers</H>
          <P>Chaque jeu tiers reste la propriété de son développeur / éditeur. Sa présence sur un store ne nous donne aucun droit de copie ou de ré-hébergement. Nous intégrons uniquement via des intégrations officielles licenciées ou des liens de stores officiels (Google Play, Steam, GOG), avec éditeur et preuve d’autorisation enregistrés en admin.</P>
          <H>Téléchargements</H>
          <P>Les liens pointent vers la page de release officielle du développeur. Nous n’hébergeons des installateurs tiers que sous licence explicite (ex. open source autorisant la redistribution), avec licence, source et état du lien affichés sur chaque page de jeu.</P>
          <H>Marques & visuels</H>
          <P>Les visuels et marques cités appartiennent à leurs propriétaires, utilisés à fin d’identification. Les visuels d’originaux sont les nôtres.</P>
          <H>Signalement & retrait</H>
          <P>Si vous détenez un droit et constatez une atteinte, écrivez-nous via le <Link className="navlink" href="/support">centre d’aide</Link> ou {site.contactEmail} ; nous agirons dans un délai raisonnable. Politique partenaires : <Link className="navlink" href="/partners">page Partenaires</Link>.</P>
        </>
      ) : (
        <>
          <H>Original games</H>
          <P>All GameVerse Originals are built in-house by our studio; we own the code, art, music and marks. They are published on this platform only and are never re-hosted elsewhere without written permission.</P>
          <H>Third-party games</H>
          <P>Every third-party game remains the property of its developer or publisher. A game being listed on a store or website grants us no right to copy or re-host it. We integrate third-party games only through licensed official embeds or official store links (Google Play, Steam, GOG), and we record publisher and permission evidence per game in the studio admin.</P>
          <H>Download files</H>
          <P>Download buttons lead to the developer’s own official release page. We never host third-party installers on our servers unless an explicit licence allows redistribution (e.g. open-source licences); licence, source and live link status are shown on every game page.</P>
          <H>Marks & cover art</H>
          <P>Cover art and trademarks referenced belong to their respective owners and are used for identification only. Original-game covers are produced by our studio.</P>
          <H>Takedowns</H>
          <P>If you own rights and believe content here infringes them, contact us through the <Link className="navlink" href="/support">help center</Link> or {site.contactEmail} and we will act within a reasonable time. Full partner policy: <Link className="navlink" href="/partners">Partners page</Link>.</P>
        </>
      )}
    </div>
  );
}
