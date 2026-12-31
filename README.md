# بوابة أبين للتنمية (Abyan Portal)

[![Build](https://img.shields.io/badge/build-passing-brightgreen)](#)
[![Tests](https://img.shields.io/badge/tests-189%2F189%20passing-brightgreen)](#)
[![Node](https://img.shields.io/badge/node-%E2%89%A522.5-blue)](#)
[![License](https://img.shields.io/badge/license-MIT-green)](#)

بوابة ويب تفاعلية ثنائية اللغة (عربية، اتجاه RTL) لخطة محافظة أبين للتنمية الاستراتيجية 2026–2031 (اليمن). تربط البوابة بين الجهات المانحة والمشاريع الإنمائية الحقيقية والمتعثرة وذات الدراسة الناقصة عبر لوحة بيانات تعتمد على البيانات، وخريطة تفاعلية للمديريات، وقاعدة معرفية، ولوحة تحكم للإدارة وإدارة المحتوى (CMS)، إضافة إلى نظام لإدارة المستجدات (الأخبار) بصوره وفيديوهاته.

## نظرة عامة

تتيح البوابة للمستخدمين استعراض أكثر من **1383 مشروعًا إنمائيًا** مستخرجة من تقييمات الاحتياجات، وتصفيتها حسب المحاور الاستراتيجية والحالة والأولوية والمديرية والقطاع الفرعي، والاطلاع على تفاصيلها عبر خريطة تفاعلية. وتشمل كذلك **لوحة تحليلية بأسلوب Power BI** تعرض مؤشرات الأداء والتوزيعات البيانية عبر ECharts، و**نظام مستجدات (أخبار)** يديره فريق عبر نظام صلاحيات (RBAC) يفصل بين أدوار المدير والمحرر والمشاهد، مع واجهة برمجية (REST API) مبنية على Node.js وقاعدة بيانات SQLite.

### مطابقة دليل المنصة (إصدار 2026)

تعمل البوابة وفق «دليل منصة بوابة أبين للتنمية» (مكتب التخطيط والتعاون الدولي — محافظة أبين، 2026)، وتشمل:

- **دورة حياة الاحتياج**: 7 مراحل و10 حالات (مسودة → بانتظار المراجعة → قيد المراجعة القطاعية → قيد المراجعة التخطيطية → بانتظار الاعتماد → معتمد → قيد التنفيذ → متعثر → مكتمل → مغلق/ملغى)، لكل طلب **رقم مرجعي فريد** (`ABY-YYYY-…`) و**سجل إجراءات غير قابل للتعديل**.
- **الأدوار والصلاحيات**: 8 أدوار من الدليل (المسؤول الأعلى، مدير النظام، محرر المحتوى والإصدارات، المنسق الحكومي، السلطة المحلية بالمديرية، ضابط التخطيط والقطاع، الجهة المانحة، المستعرض العام) و22 صلاحية موزعة على 6 مجموعات، مع **نطاق مديرية × قطاع** (التقاطع).
- **الشركاء والتعهدات ومصفوفة المواءمة**: سجل الشركاء، سجل التعهدات (الجهة، مسؤول الاتصال، المديرية، القطاع، المعالم، الحالة)، مصفوفة الموائمة والتغطية لكل مديرية × ركيزة.
- **مؤشرات اكتمال البيانات** لكل مديرية (المادة 8.2) مع قائمة أولويات الاستكمال.
- **التقرير الشهري الموحّد** (المادة 7.11): توليد آلي من بيانات الشهر ثم نشر للمكتب التنفيذي.
- **مسار المواطن** (المادة 8.3–8.4): شكاوى ومقترحات برقم مرجعي ومهلة 14 يوماً، صفحة **«تتبّع الطلب»** دون تسجيل دخول، والردود الرسمية المنشورة دون بيانات شخصية.

أبرز الميزات:

- **الرئيسية**: بطاقة تعريفية بشعار المنصة (مع تأثير لمعان) + شريط مستجدات متحرك + أحدث الأخبار.
- **لوحة القيادة (تحليلات)**: **وضع ملء الشاشة** (زر «رجوع للرئيسية» + مفتاح Escape)، **11 مؤشر أداء** (7 تشغيلية + 4 ديموغرافية: السكان/المساحة/النازحون/نسبة التغطية)، فلاتر تفاعلية، رسوم بيانية للتوزيعات، **رسوم ديموغرافية** (السكان، النوع، المساحة/الكثافة، النازحون، سبل العيش، التغطية)، **خط زمني حسب السنة**، تحليل استراتيجي نصي مولّد تلقائيًا، وخريطة المديريات مدمجة.
- **دليل المشاريع**: بحث مدمج (الاسم/الكود، الركيزة، القطاع الفرعي، المديرية) + خيارات متقدمة (الحالة/الأولوية/المصدر/نطاق التكلفة/نطاق المستفيدين) + **فرز بالنقر على رؤوس الأعمدة** (تصاعدي/تنازلي).
- **خريطة المديريات التفاعلية** باستخدام Leaflet: choropleth حسب التكلفة، **تسميات دائمة لكل مديرية**، تمييز عند المرور (hover)، **قناع داكن خارج حدود المحافظة**، ضبط تلقائي للإطار (fit bounds)، حدود بارزة، والنقر للاختيار.
- **المستجدات (الأخبار)**: CRUD كامل مع رفع صور وفيديو، تثبيت، واجهة إدارية، وعرض تفصيلي.
- **الإصدارات والمستجدات**: قاعدة معرفية مع رفع ملفات.
- **إدارة محتوى (CMS)** مع مصادقة وصلاحيات (RBAC) ودعم CSRF.
- **المشاركة المجتمعية**: وحدة **الشكاوى** و**المقترحات** (عرض والرد) بصلاحيات مخصصة (`complaints:view/respond`، `proposals:view/respond`)، مع إرسال عام للجمهور.
- **إدارة الصلاحيات (RBAC)**: واجهة `RolesView` لتعريف الأدوار وتخصيص صلاحياتها ونطاقاتها (مديريات/قطاعات) عبر `roles:manage`.
- **إدارة المستخدمين**: `UsersView` بصلاحيات ونطاقات (`users:manage`).
- **صحة المنصة/المدقق**: `SystemView` يعرض سجل المدقق والجلسات (`system:view`) + `GET /health` للتحقق من الحالة.
- **شعارات الجهات الداعمة** معروضة في الترويسة (غير تفاعلية).
- **هوية بصرية**: أيقونة العلامة (favicon/og) بتدرّج أخضر، وشعار SVG مضمّن في `Logo.tsx`.
- **أداء محسّن**: Code splitting عبر `React.lazy()` (الحزمة الرئيسية ~354 KB بدلاً من ~2,800 KB) وتحميل كسول للمكونات الثقيلة.
- دعم كامل للعربية واتجاه RTL وخط Cairo.

## التنقّل والتبويبات

يُعرّف التنقّل في `src/Portal.tsx` عبر `NAV_GROUPS` (7 مجموعات، كل منها بنود فرعية):

| المجموعة | البنود |
| --- | --- |
| **الرئيسية** | الرئيسية (بطاقة تعريفية + مستجدات) · لوحة القيادة (التحليلات) |
| **المديريات** | مديرية <name> لكل مديرية من الـ11 (تفتح الخريطة على تلك المديرية) |
| **المشاريع والإحتياجات** | دليل المشاريع · **دورة حياة المشروع** · **لوحة الاعتماد** · الخريطة والتحليل · التقرير التحليلي · **التقرير الشهري** · الأهداف الاستراتيجية |
| **الشراكات** | المنظمات الأممية · المنظمات الدولية · **التعهدات والمواءمة** |
| **الإصدارات والمستجدات** | الإصدارات |
| **الدعم** | الأسئلة الشائعة · تواصل معنا · **تتبّع الطلب** |
| **الإدارة** (مقيدة بالأدوار) | لوحة تحكم المشاريع · المستخدمون · **إدارة الأدوار والصلاحيات** · إدارة الإصدارات · إدارة المستجدات · **الشكاوى** · **المقترحات** · **اكتمال البيانات** · **صحة المنصة/المدقق** |

ملاحظة: المستجدات لا تملك تبويبًا مستقلاً؛ تظهر في «الرئيسية» وعبر شريط المستجدات، ويفتح تفصيلها من بطاقة الأخبار (`news:<id>`).

## التقنيات المستخدمة

**الواجهة الأمامية (Frontend):**

- React 19 (`^19.2.8`)
- TypeScript `~6.0.2`
- Vite 8 (`^8.2.0`) مع `@vitejs/plugin-react` `^6.0.4`
- Tailwind CSS v4 (`^4.3.3`) عبر `@tailwindcss/vite` (نهج CSS-first عبر `@theme`)
- Leaflet 1.9 (`^1.9.4`) + react-leaflet 5 (`^5.0.0`) للخريطة التفاعلية
- ECharts `^5.6.0` (لوحة التحليلات: `src/components/charts/EChart.tsx`)
- lucide-react `^1.33.0` (الأيقونات)
- @fontsource/cairo `^5.3.0` (خط Cairo العربي)

**الواجهة الخلفية (Backend):**

- Node.js بوحدات `.mjs` عادية (بدون إطار عمل) باستخدام `node:http` و `node:sqlite` (`DatabaseSync`)
- `busboy` `^1.6.0` لرفع الملفات المتعددة الأجزاء (multipart)
- `node:crypto` باستخدام scrypt لتجزئة كلمات المرور
- حماية CSRF + ملفات تعريف ارتباط للجلسات (HttpOnly / SameSite / Secure) + حدّ معدّل لتسجيل الدخول
- **Shutdown رشيق**: معالجات `SIGTERM`/`SIGINT` لإغلاق متواصل مع فاصل 10 ثوانٍ
- **`GET /health`**: نقطة نهاية للتحقق من صحة الخادم وقاعدة البيانات

**أدوات الفحص (Lint):**

- Oxlint (`^1.75.0`) مع إضافات react/typescript/oxc

## المتطلبات

- **Node.js ≥ 22.5** (الكود يستخدم `node:sqlite` `DatabaseSync` و `process.loadEnvFile`؛ يُنصح Node 22.13+/23.4+).
- npm.
- ملف `.env` مُعدّ (انظر التثبيت أدناه).

## التثبيت والتشغيل

### الإعداد الأولي

```bash
# تثبيت الاعتماديات
npm install

# نسخ ملف البيئة وإعداده
cp .env.example .env
# عدّل ملف .env واضبط القيم التالية على الأقل:
# ADMIN_USERNAME, ADMIN_PASSWORD, SESSION_TTL_DAYS
# (اختياري) PORT (افتراضي 3001)، CORS_ORIGINS
```

### بيئة التطوير (Development)

شغّل الواجهة الخلفية والواجهة الأمامية في طرفيتين منفصلتين:

```bash
# الواجهة الخلفية (REST API على المنفذ :3001)
npm run server

# الواجهة الأمامية (Vite، يوجّه طلبات /api إلى :3001)
npm run dev
```

### بيئة الإنتاج (Production)

```bash
# بناء الواجهة الأمامية
npm run build

# تشغيل الخادم (يخدم تطبيق SPA المبني من dist/)
npm run server
```

## البنية (Architecture)

**الواجهة الأمامية:**

- `src/main.tsx` → `src/App.tsx` (يغلّف `Portal`) → `src/Portal.tsx` (هيكل التطبيق الفعلي: `NAV_GROUPS`، الترويسة، شريط المستجدات، التذييل).
- **`React.lazy()` في `Portal.tsx`**: تحميل كسول للمكونات الثقيلة (GovernorateDashboard، DistrictMapView، ReportsView، AdminView، PublicationsManagerView، NewsManagerView، AdvisorChat، LifecycleView، ApprovalBoardView، PartnersView، DataQualityView، MonthlyReportView، TrackRequestView) — الحزمة الرئيسية ~305 KB.
- `src/store.ts`: عميل REST (`api`/`apiForm`) وHook `useProjects`.
- `src/auth.tsx`: `AuthProvider`، `useAuth`، `usePermissions` (can/canAny/inScope)، `canEdit`/`canDelete`/`canManageUsers`، نوع `AuthUser`/`Scope`.
- `src/data/meta.ts`: الأنواع والتصنيف (`PILLARS`، `STATUS_LIST` (10 حالات دورة الحياة)، `PRIORITY_LIST`، `SOURCE_LIST`، `DISTRICTS`، `SUB_TO_PILLAR`، `mapSectorToPillar`، `formatNum`، `formatCurrency`، واجهة `Project` مع حقول دورة الحياة `ref_code`/`stage`/`legacy_status`/`planned_start`/`planned_end`/`approval_*`/`closure_*`/`actual_beneficiaries`/`last_action_at`).
- `src/data/workflow.ts`: نموذج دورة الحياة — `STAGES` (7 مراحل مع الهدف والمسؤول)، `STATUS_TO_STAGE`، `TRANSITION_RULES`، `STAGE_ROLE_MATRIX` (مصفوفة الأدوار عبر المراحل)، `LEGACY_STATUS_MAP`/`legacyToLifecycle`، `STATUS_VARIANT`، `STATUS_ORDER`، `ACTION_LABELS`، `CLOSURE_TYPES`، `stageOf`، ونوع `ProjectAction`.
- `src/data/organizations.json` + `src/data/organizations.ts`: سجل الشركاء (7 وكالات أممية + 7 منظمات دولية) الذي يُبذر جدول `partners`.
- `src/components/Dashboard.tsx`: يصدّر `HomeView` (الرئيسية: البطاقة التعريفية بشعار المنصة ذي تأثير اللمعان + شبكة الأخبار).
- `src/components/GovernorateDashboard.tsx`: يصدّر `GovernorateDashboard` (لوحة التحليلات: 11 مؤشر أداء + فلاتر + رسوم تشغيلية وديموغرافية + خط زمني + وضع ملء الشاشة).
- `src/components/ProjectsDirectory.tsx`: يصدّر `ProjectsDirectoryView` (دليل المشاريع).
- `src/components/DistrictMap.tsx`: يصدّر `DistrictMapView` (الخريطة التفاعلية: تسميات دائمة، قناع داكن، ضبط الإطار، حدود بارزة، نقر للاختيار).
- `src/components/DistrictView.tsx`: يصدّر `DistrictView` (صفحة المديرية: نصف بطاقة تعريفية + قسم إحصاءات للمديرية).
- `src/components/NewsDetailView.tsx`: عرض تفصيلي للمستجد.
- `src/components/UsersView.tsx`: إدارة المستخدمين (صلاحيات ونطاقات).
- `src/components/RolesView.tsx`: تعريف الأدوار والصلاحيات (RBAC).
- `src/components/ComplaintsView.tsx`: عرض/رد الشكاوى.
- `src/components/ProposalsView.tsx`: عرض/رد المقترحات.
- `src/components/SystemView.tsx`: صحة المنصة والمدقق والجلسات.
- `src/components/LifecycleView.tsx`: يصدّر `LifecycleView` (بطاقات المراحل السبع + جدول كل مرحلة + سجل الإجراءات + نافذة نقل الحالة) و`ApprovalBoardView` (لوحة الاعتماد).
- `src/components/PartnersView.tsx`: يصدّر `PartnersView` (تبويبات: سجل التعهدات · مصفوفة المواءمة · بطاقات الشركاء).
- `src/components/DataQualityView.tsx`: يصدّر `DataQualityView` (نسبة الاكتمال الكلية + جدول المديريات + قائمة الأولويات).
- `src/components/MonthlyReportView.tsx`: يصدّر `MonthlyReportView` (إنشاء التقرير الشهري، نشره، وعرض لقطته مع الطباعة).
- `src/components/TrackRequestView.tsx`: يصدّر `TrackRequestView` (تتبّع الطلب بالرقم المرجعي + تبويب الردود الرسمية المنشورة).
- `src/lib/lifecycleApi.ts`: طبقة العميل لكل وحدات الدليل (الإجراءات، الانتقال، الشركاء، التعهدات، المواءمة، جودة البيانات، التقرير الشهري، التتبّع، الردود المنشورة).
- `src/components/charts/EChart.tsx` + `options.ts`: مغلّف ECharts ومصانع الخيارات (توزيعات + خيارات ديموغرافية: `populationBarOption`، `genderStackedOption`، `areaBarOption`، `displacedBarOption`، `livelihoodStackedOption`، `coverageBarOption`، `timelineLineOption`، وتدرّج أخضر في `districtBarOption`).
- `src/components/analytics/AnalyticsFilters.tsx`: شريط فلاتر التحليلات.
- `src/lib/analytics.ts`: دوال التجميع (`buildInsights` وغيرها).
- `src/lib/pillarColors.ts`: ألوان الركائز (`PILLAR_BAR`).
- `src/lib/rbac.ts`: نسخة من كتالوج الصلاحيات (`PERMISSIONS`/`PERMISSION_GROUPS`) ومنطق النطاق (`Scope`/`inScope`) من جهة العميل.
- نحو 23 مكوّن عرض تحت `src/components/` (بما فيها `ui.tsx`، `Logo`، `NavMenu`، `LoginModal`، `BriefTicker`، `ProjectForm`).

**الواجهة الخلفية (`server/*.mjs`):**

| الملف | الغرض |
| --- | --- |
| `server/index.mjs` | خادم `node:http`؛ يحوي كل معالجات المسارات (مشاريع/مصادقة/مستخدمون/إصدارات/مستجدات)، يبدأ البذر من `src/data/projects.json` إن كانت فارغة، يخدم SPA المبني، ويُشغّل نسخًا احتياطيًا دوريًا. يشمل: `GET /health` للتحقق من الحالة، shutdown رشيق (`SIGTERM`/`SIGINT`)، وفهرسة SQLite محسّنة. |
| `server/auth.mjs` | جداول `users`/`sessions`، تجزئة scrypt، جلسات/CSRF، RBAC، حدّ محاولات الدخول، بذر المدير من متغيرات البيئة. |
| `server/news.mjs` | قاعدة `data/news.db` + رفع صور/فيديو (busboy) + بذر المستجدات. |
| `server/publications.mjs` | قاعدة `data/publications.db` + تخزين الملفات في `data/files`. |
| `server/backup.mjs` | `runAllBackups()` → `VACUUM INTO` لكل قواعد البيانات (يحتفظ بـ 20 نسخة). |
| `server/verify-data.mjs` | `npm run verify` — فحص اتساق الركائز/القطاعات. |
| `server/pillar-map.mjs` | `buildPillarMap()`، `mapSectorToPillar()`. |
| `server/sync-pillars.mjs` | مزامنة `projects.pillar` من تصنيف القطاعات. |
| `server/rbac.mjs` | كتالوج الصلاحيات (22 صلاحية / 6 مجموعات)، قوالب الأدوار الثمانية من الدليل، منطق النطاق (مديريات × قطاعات)، منع تصعيد الصلاحيات، وCRUD للأدوار. |
| `server/lifecycle.mjs` | حالات/مراحل دورة الحياة، `STATUS_TO_STAGE`، `LEGACY_STATUS_MAP`، `TRANSITION_RULES`، مولّد الأرقام المرجعية `refCodeAllocator`، `initLifecycleTables` (`project_actions`, `partners`, `commitments`, `monthly_reports`)، `migrateProjects` (ترحيل الحالات + `legacy_status` + أرقام مرجعية فريدة)، `logAction`/`listActions`، `computeDataQuality`، `buildMatchingMatrix`، `buildMonthlyReport`، `listCitizenRequests`/`listPublishedResponses`/`trackCitizenRequest`، `CITIZEN_SLA_DAYS=14`. |
| `server/knowledge.mjs` | القاعدة المعرفية (`node:sqlite` + FTS5) للمستندات والمقتطفات. |
| `server/audit.mjs` | سجل المدقق (`audit.db`): تسجيل الفاعل/الدور/الإجراء/الكيان/IP لصحة المنصة. |

- **ثلاث قواعد بيانات SQLite**: `server/abyan.db` (المشاريع، المستخدمون، الجلسات)، `data/publications.db` (الإصدارات + الملفات)، `data/news.db` (المستجدات + الوسائط في `data/news-media`).
- نسخ احتياطية تلقائية بـ `VACUUM` (يحتفظ بـ 20 نسخة، كل 6 ساعات).

**المصادقة والأدوار (Auth/RBAC) والأمان:**

- **الأدوار والصلاحيات ديناميكية**: تُعرّف الأدوار وتُخصّص صلاحياتها ونطاقاتها (مديريات/قطاعات) عبر `RolesView` (`roles:manage`). تُبذر الأدوار الثمانية من الدليل (`super_admin`, `admin`, `content_editor`, `governorate_coordinator`, `local_authority`, `planning_officer`, `donor`, `viewer`) من `server/rbac.mjs`، ولا يُسمح بتعديل أدوار النظام الأساسية بالحذف.
- كتالوج صلاحيات مزدوج: `src/lib/rbac.ts` (العميل) يطابق `server/rbac.mjs` — 22 صلاحية في 6 مجموعات: المشاريع ودورة الحياة / الشركاء والتعهدات / التقارير والتحليلات / المحتوى والإصدارات / المشاركة المجتمعية والشكاوى / إدارة النظام.
- **نطاق الصلاحيات (Scope)**: تقييد حسب المديريات والقطاعات/الركائز عبر `inScope`، مع دور عام بلا نطاق.
- المشاركة المجتمعية بصلاحيات مخصصة: الشكاوى (`complaints:view/respond`) والمقترحات (`proposals:view/respond`).
- دالة `guard()` تفرض الصلاحيات لكل نقطة نهاية (endpoint).
- المدير الافتراضي من متغيرات البيئة `ADMIN_USERNAME` / `ADMIN_PASSWORD`.
- ملفات تعريف الارتباط (cookies) للجلسات من نوع HttpOnly / SameSite (+Secure في الإنتاج).
- تخزين كلمات المرور بتجزئة scrypt مع الملح (salt).
- **حماية CSRF**: كل طلبات POST/PUT/DELETE (عدا تسجيل الدخول) تتطلب ترويسة `x-csrf-token` توافق ملف تعريف الارتباط `csrf`.
- **حدّ معدّل لتسجيل الدخول**: 5 محاولات لكل عنوان IP كل 15 دقيقة.
- ترويسات حماية في `index.mjs`: `Content-Security-Policy`، `X-Frame-Options`، وغيرها.

## واجهة البرمجة (REST API)

كل المسارات تحت `/api` (تُستدعى من الواجهة الأمامية عبر `API_BASE`):

- **المشاريع**: `GET /api/projects` · `POST /api/projects` · `PUT /api/projects/:id` · `DELETE /api/projects/:id` (مدير النظام/المسؤول الأعلى) · `POST /api/reset` · `GET /api/projects/missing` · `GET /api/projects/export`.
- **دورة الحياة**: `GET /api/lifecycle/meta` · `GET /api/projects/:id/actions` · `POST /api/projects/:id/actions` (ملاحظة) · `POST /api/projects/:id/transition` (نقل الحالة) · `GET /api/actions?limit=` (السجل عبر النطاق).
- **الشركاء والتعهدات**: `GET/POST /api/partners` · `GET/PUT/DELETE /api/partners/:id` · `GET/POST /api/commitments` · `GET/PUT/DELETE /api/commitments/:id` · `GET /api/matching-matrix`.
- **جودة البيانات والتقارير**: `GET /api/data-quality` · `GET/POST /api/reports/monthly` · `GET /api/reports/monthly/:id` · `POST /api/reports/monthly/:id/publish`.
- **مسار المواطن**: `GET /api/track?ref=` · `GET /api/public-responses?type=complaints|proposals`.
- **المستجدات**: `GET /api/news` · `GET /api/news/:id` · `GET /api/news/:id/media?type=image|video` (بثّ الملف) · `POST /api/news` (admin) · `PUT /api/news/:id` · `DELETE /api/news/:id` (admin).
- **الإصدارات**: `GET /api/publications` · `GET /api/publications/:id/file` · `POST/PUT/DELETE /api/publications[/:id]` (admin).
- **المصادقة**: `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me`.
- **المستخدمون**: `GET/POST /api/users` (admin) · `PUT/DELETE /api/users/:id` (admin) · `POST /api/users/:id/password`.
- **الأدوار**: `GET/POST /api/roles` (admin) · `PUT/DELETE /api/roles/:id` (admin).
- **الشكاوى**: `GET /api/complaints` (مصفاة بالنطاق + حقول `ref_code`/`due_date`/`published`/`overdue`) · `POST /api/complaints` (عام، يعيد الرقم المرجعي) · `PUT/DELETE /api/complaints/:id` (رد مع خيار النشر).
- **المقترحات**: `GET /api/proposals` · `POST /api/proposals` (عام، يعيد الرقم المرجعي) · `PUT/DELETE /api/proposals/:id` (رد مع خيار النشر).
- **المدقق**: `GET /api/audit` (admin).
- **النسخ الاحتياطي**: `POST /api/backup` · `GET /api/backups` (admin).
- **الصحة**: `GET /health` (عام) — يتحقق من اتصال قاعدة البيانات ويعيد `{"status":"ok","timestamp":"…"}`.

## البيانات (Data)

- نحو **1383 مشروعًا** أوليًا مستخرجة من تقييمات احتياجات بصيغة Excel، وتُحوَّل عبر `gen_data.mjs` (الجذر) وسكربت `scripts/export_pillars.ps1`.
- **6 محاور استراتيجية** (بألوان مميِّزة): `FSL`، `INFRA`، `WASH`، `HUMAN`، `SOCIAL`، `GOV`.
- **11 مديرية** حقيقية (+ عنصر «كل المديريات» في `DISTRICTS`)، بإحصاءات ثابتة في `src/data/districtStats.ts` (السكان، النازحون، المساحة، توزيع النوع، سبل العيش) مع `statsByName`.
- **34 قطاعًا فرعيًا** في `SUB_TO_PILLAR`.
- يُبذر المستجد (5 منشورات) تلقائيًا عند أول تشغيل عبر `seedNewsIfEmpty`.

### تحذيرات بيانات مهمة

- **لا يوجد حقل تاريخ** على المشاريع في بيانات البذر؛ لذا فلاتر «السنة» والتوزيع الزمني تكون فارغة حتى تُثرى البيانات.
- **حقل الإنجاز (`progress`) يساوي 0 تقريبًا لكل الصفوف** (24/1383 فقط غير صفرية)؛ لذلك تقرأ مؤشرات «نسبة التنفيذ» ≈ 0% على بيانات البذر الحالية.
- **المستفيدون (`beneficiaries`) = 0** لصفوف ورقة «المتعثرة» (تُضبط إلى 0 في `gen_data.mjs`).
- توزيع المصدر (قبل الترحيل): متعثرة 130، دراسة مكتملة 322، قيمة تقديرية 427، تحتاج دراسة 504.
- **ترحيل الحالات إلى دورة الحياة** (يُطبَّق تلقائياً عند البذر/`migrateProjects`، مع حفظ الأصل في `legacy_status`): «دراسة مكتملة» → بانتظار الاعتماد (322)، «بحاجة لدراسة» → قيد المراجعة القطاعية (504)، «قيمة تقديرية» → قيد المراجعة التخطيطية (427)، و«متعثر» (127) و«قيد التنفيذ» (3) كما هي. الناتج: 1383 سجلاً برقم مرجعي فريد (`ABY-YYYY-…`).

## السكربتات المتاحة (Scripts)

| السكربت | الوصف |
| --- | --- |
| `npm run dev` | تشغيل Vite للواجهة الأمامية (يلزم خادم منفصل) |
| `npm run build` | `tsc -b && vite build` لبناء الإنتاج |
| `npm run lint` | الفحص عبر Oxlint |
| `npm run preview` | معاينة بناء الإنتاج محليًا |
| `npm run server` | تشغيل واجهة Node/SQLite REST API (يخدم SPA من `dist/`) |
| `npm run test` | تشغيل اختبارات Vitest (وحدات + تكامل، 189 اختبار) |
| `npm run backup` | `server/backup.mjs` |
| `npm run verify` | `server/verify-data.mjs` |
| `npm run regen` | تفريغ Excel ← `gen_data.mjs` ← مزامنة المحاور (ETL للبيانات). **يتطلب** تشغيل `scripts/export_pillars.ps1` (PowerShell/Excel) أولًا لإنتاج `src/data/raw-pillars.json` |

## ملاحظات

- البوابة مخصصة للعربية واتجاه RTL؛ استخدم المصطلحات التقنية والمسارات (paths) بالإنجليزية كما هي.
- الخادم يخدم الواجهة المبنية من `dist/`، لذا يلزم تشغيل `npm run build` قبل `npm run server` في الإنتاج.
- ثلاث قواعد بيانات (وليس اثنتين): `abyan.db`، `publications.db`، `news.db`.
- تُدار كلمات المرور بتجزئة scrypt، والجلسات عبر ملفات تعريف ارتباط آمنة (HttpOnly/SameSite/Secure)، مع حماية CSRF وحدّ لتسجيل الدخول.
- النسخ الاحتياطية تدار تلقائيًا (كل 6 ساعات، مع الاحتفاظ بآخر 20 نسخة).
- مؤشرات التنفيذ والتوزيع الزمني تعتمد على إثراء البيانات (الإنجاز/التاريخ) المفقودة حاليًا في بيانات البذر.

## الأمان (Security Hardening)

- **صلاحيات دقيقة (RBAC)**: كل مسار محمي بصلاحية محددة (`users:manage`, `roles:manage`, `projects:create/update/delete/import/export`, `complaints:respond`, `proposals:respond`, `documents:manage/view`, `publications:manage`, `news:manage`, `system:view`, `audit:view`…). المسؤول الأعلى (`super_admin`) يملك `*`.
- **منع تصعيد الصلاحيات**: لا يمكن لغير `super_admin` منح صلاحية `*` أو دور `super_admin`، ولا منح صلاحية لا يملكها هو؛ وأدوار الـ API تُرشَّح دائمًا على مجموعة الصلاحيات المعروفة.
- **نطاق الربط (Scope)**: الرد على الشكاوى/المقترحات والمستندات والمشاريع مقيَّد على نطاق المستخدم (مديريات/قطاعات) عبر `inScope`.
- **حماية CSRF** على كل طلبات التعديل، مع استثناء نقاط إرسال المواطنين العامة (`/api/complaints`, `/api/proposals`).
- **رؤوس أمان**: `Content-Security-Policy` (مع `form-action 'self'`)، `X-Content-Type-Options`، `X-Frame-Options: DENY`، `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`، `Referrer-Policy: no-referrer`، و`Permissions-Policy`.
- **الكوكيز الآمنة**: جلسات `HttpOnly` + `SameSite=Strict` + `Secure` خلف HTTPS (عبر `x-forwarded-proto` أو `REQUIRE_SECURE_COOKIE=1` أو `NODE_ENV=production`).
- **CORS**: مقيَّد على `CORS_ORIGINS` (مفصولة بفواصل)؛ اتركه فارغًا للسماح بنفس المصدر فقط. يسمح بـ `Content-Type` و`x-csrf-token` في `Access-Control-Allow-Headers`.
- **الحد من الإرسال**: حدّ لتسجيل الدخول (5/15 دقيقة) وحدّ لإرسال الشكاوى/المقترحات العامة (20/ساعة لكل IP).
- **الملفات المرفوعة**: امتدادات م允许ّة فقط (لا `svg`) للمستندات والإصدارات؛ والنشر يستخدم `jsPDF` (نص آمن، بلا حقن HTML).
- **الأخبار**: حقل اللون (`accent`) مقيَّد على قائمة مسموحة فقط (يمنع حقن CSS)؛ وروابط المواقع تُصفّى إلى `http(s)` فقط.
- الإصدارات (المنشورات) ومحتواها **عامة by-design** (معروضة في المعرض العام)، لذا بقيت ملفاتها متاحة دون مصادقة؛ معرّفاتها الآن عشوائية بـ 64 بت لمنع عدّ/تخمين الملفات. إن لزم جعلها خاصة فاحذف `publications:view` من `PUBLIC_PERMS` وفعّل حمايتها.
- راجع `server/openapi.json` لمواصفة الواجهة البرمجية كاملة.

## فهرس قاعدة البيانات (Database Indexes)

- `abyan.db`: `idx_projects_district`، `idx_projects_pillar`، `idx_projects_status`، `idx_projects_sector`، `idx_complaints_status`، `idx_proposals_status`، `idx_sessions_user_id`، `idx_sessions_expires_at`
- `audit.db`: `idx_audit_ts`، `idx_audit_actor`، `idx_audit_entity`

## النشر (Deployment)

المجلد `deploy/` يحتوي على ملفات إعداد جاهزة:

| الملف | الغرض |
| --- | --- |
| `deploy/nginx.conf` | عكس التوجيه (reverse proxy) + TLS + رؤوس أمان + gzip + تخزين مؤقت |
| `deploy/ecosystem.config.cjs` | إدارة العمليات عبر PM2 (الإنتاج المتعدد النسخ + warmed) |
| `deploy/abyan-portal.service` | وحدة systemd مع تقوية أمان (ProtectSystem, NoNewPrivileges, Hardening) |
| `deploy/DEPLOYMENT.md` | دليل النشر الكامل (Ubuntu + Let's Encrypt + PM2 + systemd) |

### المتغيرات البيئية للخادم

| المتغير | الوصف | الافتراضي |
| --- | --- | --- |
| `ADMIN_USERNAME` | اسم المستخدم للمسؤول | *(إلزامي)* |
| `ADMIN_PASSWORD` | كلمة مرور المسؤول | *(إلزامي)* |
| `PORT` | المنفذ | `3001` |
| `DB_PATH` | مسار قاعدة البيانات الرئيسية | `server/abyan.db` |
| `AUDIT_DB_PATH` | مسار قاعدة المدقق | `server/audit.db` |
| `NEWS_DB_PATH` | مسار قاعدة الأخبار | `server/news.db` |
| `PUBLICATIONS_DB_PATH` | مسار قاعدة الإصدارات | `server/publications.db` |
| `CORS_ORIGINS` | أصول CORS المسموحة (مفصولة بفواصل) | *(فارغ = نفس المصدر)* |
| `NODE_ENV` | بيئة التشغيل | — |

## الاختبارات (Testing)

```bash
npm test          # تشغيل جميع الاختبارات (189 اختبار)
npm run lint      # فحص الكود عبر Oxlint
```

- **اختبارات الوحدات** (`tests/unit/`): اختبارات منطقية نقية بدون I/O
- **اختبارات التكامل**: `tests/integration/smoke.test.ts` (المصادقة + RBAC + النطاق + CSRF + CORS + صحة الخادم) و`tests/integration/lifecycle.test.ts` (الترحيل، سجل الإجراءات، الانتقال، الشركاء/التعهدات/المواءمة، جودة البيانات، التقرير الشهري، تتبّع الطلب، والردود المنشورة)

## هيكل الملفات

```
abyan-portal/
├── server/
│   ├── index.mjs          # الخادم الرئيسي (node:http)
│   ├── auth.mjs            # المصادقة والجلسات
│   ├── rbac.mjs            # الصلاحيات والأدوار
│   ├── news.mjs            # قاعدة المستجدات
│   ├── publications.mjs    # قاعدة الإصدارات
│   ├── backup.mjs          # النسخ الاحتياطي
│   ├── audit.mjs           # سجل المدقق
│   ├── lifecycle.mjs       # دورة الحياة والتعهدات والتقارير الشهرية
│   ├── knowledge.mjs       # القاعدة المعرفية (FTS5)
│   └── ...
├── src/
│   ├── components/         # مكونات React (24+ ملف)
│   ├── data/               # البيانات الثابتة والنماذج
│   ├── lib/                # الأدوات المساعدة
│   ├── store.ts            # متجر المشاريع
│   ├── auth.tsx            # سياق المصادقة
│   └── Portal.tsx          # هيكل التطبيق + React.lazy
├── tests/
│   ├── unit/               # اختبارات الوحدات
│   └── integration/        # اختبارات التكامل
├── deploy/                 # ملفات النشر
├── PRODUCTION_READINESS_AUDIT.md
├── KNOWN_LIMITATIONS.md
└── package.json
```
