# دليل تشغيل AURIX HUB

## مكان ملف البيئة

أنشئ ملف البيئة محليًا في:

`backend/.env`

وفي Production لا ترفع الملف إلى GitHub؛ أضف القيم في لوحة الاستضافة نفسها داخل **Project Settings → Environment Variables**. في VPS استخدم ملفًا بصلاحيات `600` في مجلد `backend` أو مدير أسرار النظام.

## المتغيرات

```env
DATABASE_URL=
POSTGRES_URL=
ADMIN_EMAIL=
ADMIN_PASSWORD=
AUTH_SECRET=
OPENAI_API_KEY=
GROQ_API_KEY=
GEMINI_API_KEY=
GOOGLE_API_KEY=
ANTHROPIC_API_KEY=
AURIX_API_KEY=
AURIX_BASE_URL=
AURIX_PROVIDER=
AURIX_MODEL=
AURIX_IMAGE_API_KEY=
AURIX_IMAGE_BASE_URL=
AURIX_IMAGE_MODEL=
AURIX_STT_MODEL=
AURIX_VIDEO_API_URL=
AURIX_VIDEO_API_KEY=
SHOTSTACK_API_KEY=
FAL_KEY=
```

`DATABASE_URL` هو رابط PostgreSQL الحالي. `POSTGRES_URL` بديل مدعوم. `ADMIN_EMAIL` و`ADMIN_PASSWORD` ينشئان حساب الأدمن في أول تهيئة للقاعدة. `AUTH_SECRET` يجب أن يكون عشوائيًا وطوله 32 حرفًا على الأقل. استخدم واحدًا على الأقل من مفاتيح OpenAI أو Groq أو Gemini أو Anthropic للنص. مفاتيح الصور والفيديو اختيارية بحسب الموصل الموجود في الكود؛ لا تضع قيمة وهمية.

## التشغيل

```bash
cd backend
npm install
cp .env.example .env
npm start
```

للموقع:

```bash
npm install
npm run build
```

ثم ارفع محتوى المشروع حسب إعداد `vercel.json`. التطبيق لا يضع أي مفتاح داخل الواجهة.

## قاعدة البيانات

استخدم قاعدة البيانات الحالية نفسها. لا تشغّل حذفًا أو إعادة تهيئة على قاعدة إنتاج قبل أخذ نسخة احتياطية. Endpoint الصحة هو `/api/health`.

## الحالة والقيود الخارجية

اختبار مزودي الذكاء الاصطناعي والدفع والفيديو يتطلب مفاتيح حقيقية. المونتاج/الفيديو لن يعتبر مكتملًا إلا بعد ربط مزود إخراج MP4 حقيقي واختباره.

## المحادثات والتواصل والدعم

عند أول طلب API بعد النشر، تهيّئ طبقة Backend جداول `conversations` و`conversation_messages` و`contact_messages` و`support_tickets` و`support_messages` تلقائيًا باستخدام `CREATE TABLE IF NOT EXISTS`، ولا تحذف المحادثات أو المستخدمين الحاليين.

الشريط الجانبي يقرأ المحادثات من قاعدة البيانات ويعرض المعرّف والعنوان وتاريخ آخر تحديث. يدعم فتح المحادثة، إعادة تسميتها، حذفها بعد تأكيد المستخدم، وحفظ الرسائل الجديدة.

بيانات التواصل المؤكدة فقط:

- الشركة: `AURIX HUB`
- الهاتف: `01105683042`
- رابط الاتصال: `tel:+201105683042`

نموذج التواصل وتذاكر الدعم يتطلبان تسجيل الدخول، وتظهر الرسائل والتذاكر في لوحة الأدمن. لا يوجد بريد إلكتروني أو عنوان جغرافي مخترع داخل النظام.


## تخزين المرفقات في Vercel Blob Private

المشروع يستخدم Vercel Blob بوضع `Private` من داخل Backend فقط. مسار الرفع هو `POST /api/files`، ولا يتم إرسال مفتاح Blob إلى المتصفح. الرفع الحالي يمر داخل طلب JSON ويقبل ملفات حتى 3 ميجابايت؛ الملفات الأكبر تُرفض صراحةً حتى لا تتجاوز حدود طلب Vercel الحالية. دعم الرفع المباشر للملفات الكبيرة يحتاج مسار Client Upload منفصل متوافقًا مع إعداد Private، ولا يتم تفعيله بتحويل الملفات إلى Public.

أضف المتغيرات التالية في **Vercel Project Settings → Environment Variables** للبيئة Production وPreview عند الحاجة:

```env
BLOB_READ_WRITE_TOKEN=ضع_القيمة_التي_يوفرها_Vercel_هنا
BLOB_STORE_ID=معرف_المتجر_اختياري_عند_استخدام_OIDC
```

اترك `BLOB_READ_WRITE_TOKEN` و`VERCEL_OIDC_TOKEN` خارج الواجهة وملفات GitHub. إذا كان مشروع Vercel مرتبطًا ويدعم OIDC، يمكن استخدام اعتماد Vercel المتاح للـRuntime، لكن يجب اختبار الاتصال في نفس Deployment؛ تثبيت الحزمة وحده لا يعني أن المتجر متصل.

مسارات الملفات:

- `POST /api/files` مع `action: upload`: رفع ملف خاص وربطه بالمستخدم والمحادثة.
- `POST /api/files` مع `action: list`: عرض معلومات ملفات المستخدم فقط.
- `POST /api/files` مع `action: download`: تنزيل ملف بعد التحقق من الملكية.
- `POST /api/files` مع `action: delete`: حذف الملف من Blob وقاعدة البيانات بعد التحقق من الملكية.

لا يتم قبول الملف إلا إذا كان نوعه في القائمة المسموحة وتطابقت بصمته الأساسية مع نوعه. Migration المرفقات إضافية وتنفذ تلقائيًا عبر `api/_lib.js` باستخدام `CREATE TABLE IF NOT EXISTS` و`ALTER TABLE ... ADD COLUMN IF NOT EXISTS`، ولا تحذف أي بيانات موجودة.

للفحص المحلي الآمن، من جذر المشروع شغّل:

```powershell
npm install
npm run test:files:mock
npm audit
npm run build
```

اختبار Mock لا يثبت اتصال Vercel الحقيقي. بعد إضافة متغيرات Vercel، اختبر تسجيل الدخول ثم ارفع PNG أو PDF صغيرًا من داخل محادثة، افتح المحادثة مرة أخرى، نزّل المرفق، ثم اختبر الحذف. لا تضع ملف `.env` الحقيقي داخل ZIP أو GitHub.
