# تقرير إصلاح الأغلفة واللقطات — GameVerse (2026-11-26)

الفرع: `arena/f8c31bd3-gameverse` · آخر كوميت: `28c5799` · مدفوع إلى GitHub ✅

## 1. ماذا أُصلح

| المشكلة (من تقرير التدقيق) | الحالة الآن |
|---|---|
| 6 أغلفة PNG وزنها 1.84–2.81 MB | كلها `.webp` بـ 58–194 KB (−92%) |
| 9 بطاقات نصية بلا فن حقيقي | mindustry / supertux / astray / clumsy-bird / hedgewars / battle-for-wesnoth لها فن أو بطاقة 16:9 مصمّمة؛ 0-ad / veloren / teeworlds / xonotic تشير إلى `*-gameplay-v1` |
| أغلفة عمودية أو غير 16:9 (shadow-dash, jewel-quest, nitro-street, stunt-rally, warzone-2100, openra, luanti, openttd, mindustry, shattered-pixel-dungeon) | كلها الآن 1280×720 مقصوصة بمركز الصورة |
| ملفات ميتة (13 SVG بديل نصي، نسخ jpg/png مكرّرة) | محذوفة |
| 16 لقطة بامتداد `.jpg` ومحتواها PNG | أعيد ترميزها JPEG حقيقية (`public/screenshots` 16 MB → 5.4 MB) |
| كاش `immutable` سنة على `/covers` يمنع ظهور أي تحديث | `?v=gv4` + `Cache-Control` صريح في `next.config.mjs` |
| بطاقات `<img>` مكسورة عند غياب الملف | كل عرض غلاف/لقطة يمرّ عبر `GameCover` (fallback + onError) |

الحجم الكلي: `public/covers` 25 MB → **4.2 MB**، `public/screenshots` 16 MB → **5.4 MB**.

## 2. الملفات الأساسية

- `migrations/031_cover_art_integrity.sql` — بديل 026 و030: أربع كتل UPDATE محمية بالقيمة القديمة (لا تلمس فناً اختاره المالك يدوياً). كل مساراتها الجديدة موجودة على القرص (تم التحقق آلياً).
- `scripts/optimize-covers.mjs` — خط الإنتاج القابل للتكرار: `node scripts/optimize-covers.mjs` (خطة) و`--write` (تنفيذ).
- `scripts/audit-catalog.mjs` — صار يرفض أي غلاف > 260 KB، أو غير 16:9، أو نسخة raster مكرّرة، أو بطاقة نصية، أو `<img>` لا يمرّ بـ GameCover. أُضيف `npm run audit`.
- `src/lib/cover.ts` — `?v=gv4`.
- `next.config.mjs` — ترويسات الكاش.

التحقق: `npm run typecheck` ✅ · `npm run build` ✅ · `npm run audit` ✅ (45 مسار غلاف + 18 محرّك).

## 3. ما يحتاج إجراءً منك (لا يمكن تنفيذه من هنا)

1. **تطبيق الـmigration على قاعدة الإنتاج** — يحتاج `DATABASE_URL` وإذنك:
   ```bash
   DATABASE_URL=... npm run migrate
   ```
   بدونها يبقى كتالوج الإنتاج يشير إلى مسارات قديمة (الصور ما زالت موجودة على القرص كي لا ينكسر شيء، لكن التحديث لن يُرى).
2. **إعادة نشر Vercel** بعد التطبيق كي تُخدم الملفات الجديدة مع `gv4`.
3. **النطاق** `gameverse.is-pro.dev` (أو `gamevers.is-pro.dev` كما في `src/lib/origin.ts`) — لا يزال معلّقاً على خطوات GitHub/DNS من الرسالة السابقة.

> ملاحظة: تشغيل السيرفر محلياً يرجّع 500 لأن `DATABASE_URL` غير موجود في الساندبوكس؛ هذا ليس عطلاً في التعديلات — البناء والإعدادات والملفات كلها سليمة.
