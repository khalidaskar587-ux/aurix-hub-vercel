AURIX — خطوات التشغيل على Vercel + Neon

تم تحسين النسخة في v9 لمعالجة الظهور والنقرات:
- إضافة محتوى HTML قابل للزحف داخل الصفحة الرئيسية مع H1 وH2 وروابط حقيقية.
- إزالة روابط الهاش من Sitemap.
- توليد 12 صفحة SEO مستقلة: من نحن، الدخول، الأسعار، منظومة البحث، التواصل، الخصوصية، الشروط، المدونة، وثلاث مقالات متخصصة.
- إضافة title وmeta description وcanonical وOpen Graph وWebPage JSON-LD لكل صفحة.
- إضافة روابط داخلية بين الصفحات.
- تحديث robots.txt وإضافة Sitemap صحيح.

التشغيل والنشر:
1) أنشئ قاعدة بيانات مجانية على neon.tech وانسخ رابط الاتصال.
2) على Vercel أضف متغيرات البيئة المطلوبة: DATABASE_URL أو POSTGRES_URL، AUTH_SECRET، ومفتاح مزود الذكاء الاصطناعي مثل OPENAI_API_KEY أو GEMINI_API_KEY. ويمكن إضافة TAVILY_API_KEY للبحث على الإنترنت.
3) ارفع الملفات من جذر الأرشيف. إعداد vercel.json يستخدم node build.js وOutput Directory = dist.
4) بعد النشر افتح https://رابطك.vercel.app/sitemap.xml وتأكد أنه يعرض الروابط الحقيقية بدون #.
5) في Google Search Console استخدم Inspect URL للصفحة الرئيسية والصفحات الجديدة، ثم Request indexing، وأرسل sitemap.xml.

ملاحظة SEO: التعديلات التقنية لا تعني زيادة فورية. Google يحتاج إلى إعادة الزحف وجمع بيانات جديدة؛ راقب الانطباعات وCTR ومتوسط الترتيب بعد 2–6 أسابيع، وقارن كل صفحة وكلمة قبل وبعد.

تشغيل محلي:
npm install
npm run build
python3 -m http.server 4177 --directory dist

الخدمات التي تحتاج مفاتيح خارجية موضحة في متغيرات البيئة. لا تضع الأسرار داخل index.html.
