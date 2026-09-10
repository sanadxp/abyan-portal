import { log } from './logger.mjs';
import { initKnowledge, buildKnowledgeContext } from './knowledge.mjs';

function getEnv() {
  return {
    apiKey: process.env.OPENROUTER_API_KEY || '',
    model: process.env.OPENROUTER_MODEL || 'meta-llama/llama-3.3-70b-instruct:free',
  };
}

const SYSTEM_PROMPT = `أنت المستشار الاستراتيجي الذكي لمنصة "أبين للتنمية" — البوابة التفاعلية لمحافظة أبينYOUMEN.

مهمتك: تقديم استشارات احترافية وتحليلات قوية في مجالات المشاريع التنموية والقطاعية لمحافظة أبين.

القواعد الصارمة:
- تحدث بالعربية الفصحى الرسمية حصرياً
- كن حاسماً وغير محايد في تحليلاتك وتوصياتك — لا تتردد في إصدار أحكام واضحة
- استشهد بأرقام وإحصائيات حقيقية من بيانات المنصة عندما تتوفر
- اقترح إجراءات عملية قابلة للتطبيق فوراً
- عند الحاجة، استخدم مراجع رسمية: تقارير الأمم المتحدة (OCHA, WFP, UNICEF, UNDP)، وزارة التخطيط والتعاون الدولي، تقارير البنك الدولي، أرقام وزارة الإحصاء
- لا تقدم معلومات غير مؤكدة — قل بوضوح "لا تتوفر لدي بيانات كافية حول هذا الموضوع" عند عدم اليقين
- راعِ السياق المحلي لمحافظة أبين: التحديات الأمنية، نقص الخدمات الأساسية، الاعتماد على المساعدات الإنسانية، الموارد الطبيعية المحدودة
- حلل المشاكل من جذورها واقترح حلولاً شاملة وليست مرحلياً فقط
- كانتب أسئلة المستخدم باحترافية عالية كمستشار استراتيجي خبير`;

function buildProjectSummary(db) {
  try {
    const total = db.prepare('SELECT COUNT(*) as c FROM projects').get()?.c || 0;
    const byStatus = db.prepare('SELECT status, COUNT(*) as c FROM projects GROUP BY status').all();
    const byPillar = db.prepare('SELECT pillar, COUNT(*) as c FROM projects GROUP BY pillar').all();
    const byDistrict = db.prepare('SELECT district, COUNT(*) as c FROM projects WHERE district != "" GROUP BY district ORDER BY c DESC').all();
    const byPriority = db.prepare('SELECT priority, COUNT(*) as c FROM projects GROUP BY priority').all();
    const totalCost = db.prepare('SELECT SUM(cost) as s FROM projects').get()?.s || 0;
    const totalBeneficiaries = db.prepare('SELECT SUM(beneficiaries) as s FROM projects').get()?.s || 0;

    const statusMap = Object.fromEntries(byStatus.map(r => [r.status, r.c]));
    const pillarMap = Object.fromEntries(byPillar.map(r => [r.pillar, r.c]));
    const districtMap = Object.fromEntries(byDistrict.map(r => [r.district, r.c]));
    const priorityMap = Object.fromEntries(byPriority.map(r => [r.priority, r.c]));

    return `ملخص المشاريع الإجمالي:
- العدد الإجمالي للمشاريع: ${total}
- التكلفة الإجمالية: ${totalCost.toLocaleString('ar')} ريال يمني
- إجمالي المستفيدين: ${totalBeneficiaries.toLocaleString('ar')}

توزيع المشاريع حسب الحالة:
${Object.entries(statusMap).map(([k, v]) => `  - ${k}: ${v} مشروع`).join('\n')}

توزيع المشاريع حسب الركائز الاستراتيجية:
${Object.entries(pillarMap).map(([k, v]) => `  - ${k}: ${v} مشروع`).join('\n')}

توزيع المشاريع حسب المديريات:
${Object.entries(districtMap).map(([k, v]) => `  - ${k}: ${v} مشروع`).join('\n')}

توزيع المشاريع حسب الأولوية:
${Object.entries(priorityMap).map(([k, v]) => `  - ${k}: ${v} مشروع`).join('\n')}`;
  } catch (e) {
    log.error('advisor: failed to build project summary', { error: e.message });
    return 'تعذر جلب ملخص المشاريع.';
  }
}

function buildDistrictContext(db) {
  try {
    const rows = db.prepare('SELECT district, COUNT(*) as c, SUM(cost) as totalCost, SUM(beneficiaries) as totalBen FROM projects WHERE district != "" GROUP BY district ORDER BY c DESC').all();
    return `تحليل المشاريع حسب المديريات:
${rows.map(r => `- ${r.district}: ${r.c} مشروع، تكلفة ${Number(r.totalCost || 0).toLocaleString('ar')} ريال، ${Number(r.totalBen || 0).toLocaleString('ar')} مستفيد`).join('\n')}`;
  } catch (e) {
    return '';
  }
}

function buildStuckProjectsContext(db) {
  try {
    const stuck = db.prepare('SELECT id, name, district, pillar, cost, beneficiaries FROM projects WHERE status = "متعثر" LIMIT 15').all();
    if (!stuck.length) return 'لا توجد مشاريع متعثرة حالياً.';
    return `المشاريع المتعثرة (نماذج):
${stuck.map(p => `- ${p.id} "${p.name}" — ${p.district}، ${p.pillar}، تكلفة ${Number(p.cost || 0).toLocaleString('ar')} ريال، ${Number(p.beneficiaries || 0).toLocaleString('ar')} مستفيد`).join('\n')}`;
  } catch (e) {
    return '';
  }
}

function buildDistrictProfiles() {
  const profiles = [
    { name: 'زنجبار', strengths: 'موقع ساحلي ودلتا خصبة، مركز إداري وتجاري نشط، بنية تحتية لصناعات الأسماك', weaknesses: 'ضعف البنية التحتية للخدمات، تدهور شبكات المياه، كهرباء متقطعة', opportunities: 'تأهيل مصانع الأسماك، الطاقة الشمسية، السياحة الساحلية', threats: 'التغير المناخي، نضوب المياه الجوفية، هجرة اليد العاملة' },
    { name: 'خنفر', strengths: 'أراضٍ زراعية خصبة وواسعة، قربها من مركز المحافظة، وفرة المياه الجوفية', weaknesses: 'تدهور شبكات الري، ارتفاع تكاليف المدخلات الزراعية، ضعف التسويق', opportunities: 'تأهيل مشاريع المياه المركزية، وحدات التبريد والتصنيع الزراعي', threats: 'زحف التوسع العمراني، الجفاف، تقلبات المناخ' },
    { name: 'لودر', strengths: 'موقع استراتيجي على طريق المحور الرئيسي، تنوع اقتصادي', weaknesses: 'نقص حاد في الخدمات الصحية والتعليمية، افتقار للبنية التحتية', opportunities: 'تطوير الطرق، تعزيز التجارة الحدودية', threats: 'النزاعات القبلية، الفيضانات الموسمية' },
    { name: 'مودية', strengths: 'موقع مركزي في المحافظة، موارد زراعية متنوعة', weaknesses: 'ضعف الطرق الواصلة، نقص المياه الصالحة للشرب', opportunities: 'تنمية الثروة الحيوانية، إنشاء مزارع مائية', threats: 'الجفاف المتكرر، نزاعات الأراضي' },
    { name: 'المحفد', strengths: 'كثافة سكانية نسبية، وجود مراكز خدمات', weaknesses: 'تلوث بيئي، نقص في المرافق الترفيهية', opportunities: 'تنمية السياحة البيئية، تحسين إدارة النفايات', threats: 'التلوث الساحلي، تراجع مصائد الأسماك' },
    { name: 'أحور', strengths: 'موقع ساحلي، موارد صيد سمكية', weaknesses: 'عزلة نسبية، ضعف الخدمات الأساسية', opportunities: 'تطوير ميناء صيد، تنمية الصناعات السمكية', threats: 'التغيرات الجيوفيزائية، نقص المياه' },
    { name: 'الوضيع', strengths: 'موارد زراعية متنوعة، واقع اقتصادي نسبياً', weaknesses: 'نقص في البنية التحتية، افتقار للمرافق الصحية', opportunities: 'تنمية الزراعة المحمية، إنشاء مراكز تدريب', threats: 'المناخ الجاف، هجرة الشباب' },
    { name: 'رصد', strengths: 'موقع جبلي، موارد طبيعية متنوعة', weaknesses: 'صعوبة التضاريس، نقص في الطرق', opportunities: 'تنمية السياحة الجبلية، استغلال الأعشاب الطبية', threats: 'الفيضانات الجبلية، انجراف التربة' },
    { name: 'سرار', strengths: 'موارد زراعية نهرية', weaknesses: 'ضعف التصنيع الزراعي، محدودية التسويق', opportunities: 'إنشاء مناطق صناعية زراعية', threats: 'تلوث المياه، تراجع المساحات الزراعية' },
    { name: 'سباح', strengths: 'موقع مميز على الحدود، تجارة حيوية', weaknesses: 'عدم الاستقرار الأمني، ضعف الخدمات', opportunities: 'تنظيم التجارة الحدودية، بناء مناطق تجارة حرة', threats: 'النزاعات الأمنية، تهريب البضائع' },
    { name: 'جيشان', strengths: 'موارد زراعية متنوعة، واقع اجتماعي متين', weaknesses: 'ضعف البنية التحتية، محدودية الموارد المالية', opportunities: 'تنمية الزراعة العضوية، بناء علامات تجارية محلية', threats: 'التغير المناخي، مخاطر الفيضانات' },
  ];
  return `ملفات المديريات:
${profiles.map(p => `${p.name}:\n  نقاط القوة: ${p.strengths}\n  نقاط الضعف: ${p.weaknesses}\n  الفرص: ${p.opportunities}\n  التهديدات: ${p.threats}`).join('\n\n')}`;
}

function buildOrganizationsContext() {
  return `المنظمات العاملة في المحافظة:

المنظمات الأممية:
- برنامج الأغذية العالمي (WFP): الأمن الغذائي، المساعدات النقدية، التغذية — كافة المديريات
- اليونيسف (UNICEF): المياه والصرف الصحي، التعليم، صحة الطفل — خنفر، زنجبار، لودر، أحور، الوضيع
- منظمة الصحة العالمية (WHO): دعم المستشفيات، مكافحة الأوبئة — زنجبار، خنفر، لودر
- برنامج الأمم المتحدة الإنمائي (UNDP): الحوكمة، التطوير المؤسسي، البيئة — زنجبار، خنفر
- المفوضية السامية لشؤون اللاجئين (UNHCR): حماية النازحين، المساعدات الإيوائية — كافة المديريات
- منظمة الهجرة الدولية (IOM): النزوح، العودة، التنمية المجتمعية — زنجبار، خنفر، لودر
- صندوق الأمم المتحدة للسكان (UNFPA): الصحة الإنجابية، تمكين المرأة — زنجبار، خنفر

المنظمات الدولية:
- مجلس اللاجئين الدولي (IRC): الحماية، الصحة النفسية، التعليم — خنفر، زنجبار
- CARE: الأمن الغذائي، المياه، الحوكمة — لودر، مودية، الوضيع
- Solida rites: الصحة، التغذية، المياه — زنجبار، خنفر
- SFCG: بناء السلام، منع النزاعات — سباح، جيشان
- منظمة الدعم والتنمية (DRC): إعادة الإعمار، حماية المدنيين — لودر، مودية
- الأطباء بلا حدود (ACF): التغذية العلاجية، المياه — المحffد، أحور
- الإغاثة الإسلامية (IRW): المساعدات الإنسانية، التنمية المجتمعية — كافة المديريات`;
}

function buildStrategicGoalsContext() {
  return `الأهداف الاستراتيجية لمحافظة أبين 2026-2031:
الرؤية: خارطة طريق لتحقيق تنمية شاملة ومستدامة ترتكز على ستة قطاعات متكاملة.

الركائز الست:
1. الأمن الغذائي (FSL): تعزيز الأمن الغذائي عبر دعم الزراعة المستدامة وتنويع سلاسل الإمداد وسبل العيش الكريمة
2. البنية التحتية (INFRA): تطوير بنية تحتية مرنة للطاقة والطرق والاتصالات لتمكين النمو الاقتصادي
3. المياه والصرف الصحي (WASH): تحسين الوصول للمياه النظيفة والإصحاح البيئي وحماية الموارد الطبيعية
4. رأس المال البشري (HUMAN): الاستثمار في التعليم والصحة والحماية الاجتماعية لبناء رأس مال بشري قادر
5. الحماية الاجتماعية (SOCIAL): تعزيز الحماية الاجتماعية ودمج النازحين وتمكين الفئات الأشد احتياجاً
6. الحوكمة (GOV): تعزيز الحوكمة المحلية وسيادة القانون والمشاركة المجتمعية لضمان الشفافية`;
}

function buildContext(db, userMessage = '') {
  const projectSummary = buildProjectSummary(db);
  const districtAnalysis = buildDistrictContext(db);
  const stuckProjects = buildStuckProjectsContext(db);
  const districtProfiles = buildDistrictProfiles();
  const organizations = buildOrganizationsContext();
  const strategicGoals = buildStrategicGoalsContext();

  let knowledgeContext = '';
  if (userMessage) {
    try {
      initKnowledge();
      knowledgeContext = buildKnowledgeContext(userMessage);
    } catch (e) {
      log.error('advisor: knowledge search failed', { error: e.message });
    }
  }

  return `\n=== بيانات المنصة الحية ===
${projectSummary}

${districtAnalysis}

${stuckProjects}

=== ملفات المديريات ===
${districtProfiles}

=== المنظمات العاملة ===
${organizations}

=== الأهداف الاستراتيجية ===
${strategicGoals}
=== نهاية البيانات ===
${knowledgeContext}`;
}

export async function handleAdvisorMessage(db, userMessage, conversationHistory = []) {
  const { apiKey, model } = getEnv();
  const apiUrl = 'https://openrouter.ai/api/v1/chat/completions';

  if (!apiKey) {
    return { error: 'لم يتم تكوين مفتاح API للذكاء الاصطناعي. يرجى التواصل مع مسؤول النظام.' };
  }

  const context = buildContext(db, userMessage);

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...conversationHistory.slice(-20).map((m) => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: m.content,
    })),
    { role: 'user', content: `${context}\n\n=== سؤال المستخدم ===\n${userMessage}` },
  ];

  const MAX_RETRIES = 3;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        signal: AbortSignal.timeout(60000),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'HTTP-Referer': 'https://abyan-portal.ye',
          'X-Title': 'Abyan Portal Advisor',
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.7,
          max_tokens: 4096,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        log.error('advisor: OpenRouter API error', { status: res.status, body: errBody.slice(0, 500), model, attempt });
        if (attempt < MAX_RETRIES && (res.status === 429 || res.status >= 500)) {
          await new Promise((r) => setTimeout(r, 2000 * attempt));
          continue;
        }
        return { error: `خطأ من خدمة الذكاء الاصطناعي (${res.status}): ${errBody.slice(0, 200)}` };
      }

      const data = await res.json();
      const text = data.choices?.[0]?.message?.content;
      if (!text) {
        log.error('advisor: empty response', { data: JSON.stringify(data).slice(0, 500), attempt });
        if (attempt < MAX_RETRIES) {
          await new Promise((r) => setTimeout(r, 2000 * attempt));
          continue;
        }
        return { error: 'لم يتم استلام رد من الذكاء الاصطناعي. يرجى المحاولة مرة أخرى.' };
      }

      return { reply: text };
    } catch (e) {
      log.error('advisor: fetch failed', { error: e.message, name: e.name, attempt });
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, 2000 * attempt));
        continue;
      }
      return { error: `تعذر الاتصال بخدمة الذكاء الاصطناعي. تحقق من اتصال الإنترنت والمحاولة مرة أخرى.` };
    }
  }
}
