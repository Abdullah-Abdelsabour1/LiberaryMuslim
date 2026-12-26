# تقرير تحديث مكتبة المسلم — React SPA

23 ديسمبر 2026. المرجع: أرشيف React 19 السابق، المبني من المشروع الأصلي. التغيير المطلوب صراحةً هو الانتقال من MPA المسبق التصيير إلى SPA مع React Router. لا يتغير المحتوى الديني أو تصميم CSS، ولا تتغير خدمات البيانات أو صيغ LocalStorage.

## التغيير المعماري

- إزالة سكربت prerender ومداخل HTML المتعددة وإعداد Vite MPA. يتكون البناء من ملف HTML واحد فقط.
- createRoot، createBrowserRouter، RouterProvider، Outlet مع Layout وQueryClient مستمرين؛ تحميل المسارات عند الطلب، ScrollRestoration، وروابط Link في جميع عناصر التنقل الداخلي.
- مسارات تحويل React Router للروابط القديمة، تحفظ query وhash باستخدام replace.
- العناوين والوصف يحدّثان في المتصفح، ومكوّن مستقل للحالة غير الموجودة. ملفات الصور والخطوط تحمّل من جذر النطاق حتى عند المسارات المتداخلة.
- إعدادات fallback للاستضافة الثابتة Vercel وNetlify وApache. لم تُنفّذ عملية نشر خارجية.
- ملفات package.json وpackage-lock.json تحافظ على نسخ الحزم السابقة (React 19.3.1، React Router 8.5.5، Vite 8.4.5، TypeScript 6.0.3). لا مكتبات إنتاج جديدة.
- المهارات ذات الصلة التي روجعت لهذا التحديث: feature-arch وreact. استُخدمت للمحافظة على الفصل بين الطبقات والحالة ومكوّنات المسارات. وثائق React Router الرسمية استُخدمت للتحقق من createBrowserRouter وroute.lazy.

## خريطة المسارات

| الرابط السابق | الرابط الجديد | المكوّن (داخل src) |
|---|---|---|
| /All_lectures.html | /lectures | features/lectures/Preachers.tsx |
| /choosequraan.html | /quran | features/quran/Choose.tsx |
| /planForQuraan.html | /quran/plan | features/quran/Plan.tsx |
| /developer.html | /developer | features/contact/Developers.tsx |
| /QAS.html | /questions | features/quiz/Questions.tsx |
| /books.html | /books | features/books/Books.tsx |
| /bahlyLectures.html | /lectures/bahly | features/lectures/BahlyList.tsx |
| /ElghalizLectures.html | /lectures/elghaliz | features/lectures/ElghalizList.tsx |
| /AmmerLecctures.html | /lectures/ammer | features/lectures/AmmerList.tsx |
| /playLectures.html | /lectures/watch | features/lectures/Watch.tsx |
| /Names_Of_Allah.html | /names-of-allah | features/names/Names.tsx |
| /swarNames.html | /quran/surahs | features/quran/Surahs.tsx |
| /hadith.html | /hadith | features/hadith/Hadith.tsx |
| /contact.html | /contact | features/contact/Contact.tsx |
| /moshaf_and_Tafsier.html | /quran/read | features/quran/Reader.tsx |
| /adkkar.html | /adhkar | features/adhkar/Adhkar.tsx |
| /prayerTiming.html | /prayer-times | features/prayer/PrayerTimes.tsx |
| /quraanAudio.html | /quran/listen | features/audio/AudioPage.tsx |
| /tasbih.html | /tasbih | features/tasbih/Tasbih.tsx |
| /index.html | / | features/home/Home.tsx |


## التحقق والقيود

- نجح npm ci، npm run build، npm run typecheck، npm run lint، npm run format:check، و8 اختبارات Vitest.
- نجحت الاختبارات المباشرة للمسارات العشرين والتحديث والروابط السابقة. اختبار التنقل يقيس طلبات document ويتحقق أن عناصر HTML وHeader نفسها تبقى عند التنقل، وأن استعلام قائمة السور لم يُطلب مرة أخرى عند الرجوع.
- 40 لقطة شاشة كاملة متطابقة بايتًا ببايت بين البناء السابق والحالي، جميع الصفحات العشرين بعرض 390 و1440، مع وقت وخطوط واستجابات اختبار محلية متطابقة. لم تظهر صور معطلة أو فائض أفقي في هذه العينة. راجع verification/spa-visual.json. ملفات CSS والأصول السابقة مطابقة بايتًا ببايت.
- نجحت اختبارات استعادة العدّاد وخط القارئ والمواقيت وسجل الرئيسية والتزامن، وفحص axe للسبحة. لا تغييرات على src/shared/storage.ts. يتطلب استمرار البيانات النطاق والبروتوكول والمنفذ نفسها.
- استجابات API في الاختبارات مجمّدة؛ لم يعاد اختبار الشبكة الخارجية الحية في هذا الإصدار. اختبارات تشغيل MP3 الأصلي اختيارية ولم تتوفر عينة الصوت في بيئة الاختبار. مصدر الأحاديث غير مرفق كما في النسخة الأصلية.
- لا توجد قياسات Lighthouse حديثة لهذا التحديث، ولا يمكن نسبة القياسات السابقة إلى SPA. نتائج الترحيل الأول محفوظة في verification/previous-mpa، وهي تاريخية فقط. لم تُعد المقارنة الكاملة لجميع المقاسات التسعة وحالات النوافذ؛ المقارنة الحالية تغطي عرضين وجميع المسارات.
- تصيير SPA يبدأ في المتصفح بدل مستندات HTML مسبقة؛ لا معنى للقول إن جميع صفحات المحتوى مستقلة الفهرسة دون تنفيذ JavaScript. هذه مفاضلة مقصودة للمطلب الجديد. يتطلب تحديث URL عميق إعداد fallback، والنشر المستهدف في جذر النطاق.
- تحذيرات البناء: حجم hls.js أكبر من 500KB لكنه محمّل عند الطلب فقط؛ يظهر تحذير bundler لتوجيهات use client في مكتبات الطرف الثالث. البناء اكتمل بنجاح.

## نتيجة الاختبار النهائية

- Playwright: نجح 37 اختبارًا وتخطّي اختبار MP3 الاختياري الوحيد (38 حالة إجمالاً).
- Vitest: نجحت الاختبارات الثمانية، ليصبح الإجمالي 45 اختبارًا ناجحًا وحالة اختيارية متخطاة.
- التمرير إلى fragment والرجوع إلى موضع التمرير السابق اجتاز اختبارًا إضافيًا. تأكد اختبار التنقل من طلب document واحد فقط في رحلة الرئيسية ← القرآن ← المصحف ← القارئ ← الرجوع والتقدم.
- تم تشغيل npm run dev والتحقق من تطابق استجابة HTML للصفحة الرئيسية والرابط المباشر /quran/read?id=1، والتنقل في المتصفح حتى /quran دون أخطاء pageerror.
