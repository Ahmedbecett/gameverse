# حالة: مستبعد (2026-10-22)

سياسة is-a.dev لا تقبل منصات الألعاب (تبليغ المالك)، لذا أُلغي هذا المسار بالكامل.
البديل المعتمد في  النسخة 3: desec.io (gameverse.dedyn.io) ثم eu.org.

---
(النص الأدنى تاريخي فقط — لا تُنفذه)

# طلب النطاق gameverse.is-a.dev — دليل التقديم اليدوي (خطوتان، ~3 دقائق)

سياسة مستودع is-a.dev ترفض الطلبات المولدة/المرسلة آلياً، لذا التقديم يكون يدوياً من حسابك
`Ahmedbecett` بالضبط. كل ما تحتاجه أدناه جاهز للنسخ واللصق.

## 1) أنشئ ملف الطلب في fork الخاص بك
1. ادخل github.com بحسابك واعمل Fork للمستودع `is-a-dev/register`.
2. في الـfork لديك: Add file → Create new file بالمسار: `domains/gameverse.json`
3. الصق هذا المحتوى حرفياً (سجل CNAME نحو Vercel):

```json
{
  "domain": "gameverse",
  "owner": {
    "username": "Ahmedbecett",
    "email": "ahmedbecetti41@gmail.com"
  },
  "record": {
    "CNAME": "cname.vercel-dns.com"
  }
}
```

4. Commit message: `Add gameverse.is-a.dev for my game platform`.
   (إن كان `gameverse` محجوزاً جرّب بالترتيب: `gameversehq` ثم `playgameverse` — وغيّر قيمة domain واسم الملف معاً.)

## 2) افتح Pull Request نحو المستودع الأم
- من صفحة الـfork: Contribute → Open pull request.
- اكتب وصف الـPR بكلماتك أنت (سطران يكفي): ما المنصة ولماذا تريد النطاق. لا تستخدم نصاً مولداً آلياً — سياساتهم تفحص ذلك.
- المراجعة 24–72 ساعة.

## بعد الدمج (دوري أنا)
- إضافة `gameverse.is-a.dev` لمشروع Vercel عبر API، تحديث `SITE_URL`، نشر، إعادة تحقق Search Console،
  وتشغيل حزمتي الاختبارات (118 مجهول + 160 شامل) على النطاق الجديد. canonical وsitemap وhreflang تتحدث تلقائياً.
