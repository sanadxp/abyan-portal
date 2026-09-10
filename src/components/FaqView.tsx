import { HelpCircle } from 'lucide-react';
import { Card } from './ui';

const FAQS = [
  {
    q: 'كيف يمكنني تصفح مشاريع محافظة أبين؟',
    a: 'من تبويب "دليل المشاريع" يمكنك البحث والتصفية حسب المديرية والقطاع والحالة، كما يمكنك استعراض المشاريع على الخريطة التفاعلية.',
  },
  {
    q: 'هل البيانات المعروضة محدّثة؟',
    a: 'نعم، تُحدّث البيانات بشكل دوري من مصادر المحافظة، وتظهر نسب الإنجاز والتكلفة بحسب آخر رفع للبيانات.',
  },
  {
    q: 'كيف أستعرض التقارير والإصدارات الرسمية؟',
    a: 'تجد التقرير التحليلي تحت تبويب "التقرير التحليلي"، والإصدارات الرسمية (خطط، دراسات، عروض) ضمن تبويب "الإصدارات" مع إمكانية المعاينة والتنزيل.',
  },
  {
    q: 'من يمكنه إدارة المحتوى داخل المنصة؟',
    a: 'يمتلك المشرفون والمحررون صلاحية الوصول إلى "لوحة تحكم المشاريع" وإدارة المستخدمين والإصدارات، وفقاً لمستوى الصلاحية الممنوح.',
  },
  {
    q: 'هل يمكنني تنزيل بيانات المشاريع؟',
    a: 'نعم، من لوحة تحكم المشاريع يمكن تصدير القائمة المفلترة إلى ملف CSV، كما تدعم صفحات التقارير الطباعة والتصدير.',
  },
  {
    q: 'كيف أتواصل مع فريق المنصة؟',
    a: 'عبر تبويب "تواصل معنا" يمكنك إرسال رسالتك واستعراض بيانات التواصل الرسمية للمحافظة.',
  },
];

export const FaqView = () => {
  return (
    <div className="space-y-6 animate-in max-w-3xl mx-auto">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-slate-800 flex items-center justify-center gap-2">
          <HelpCircle className="w-6 h-6 text-emerald-600" />
          الأسئلة الشائعة
        </h2>
        <p className="text-sm text-slate-500 mt-1">إجابات عن أكثر الاستفسارات شيوعاً حول استخدام البوابة.</p>
      </div>

      <div className="space-y-3">
        {FAQS.map((f, i) => (
          <Card key={i} className="p-0 overflow-hidden">
            <details className="group">
              <summary className="flex items-center justify-between gap-3 px-5 py-4 cursor-pointer list-none text-slate-800 font-semibold select-none">
                <span>{f.q}</span>
                <span className="text-emerald-600 text-xl leading-none transition-transform duration-200 group-open:rotate-45">+</span>
              </summary>
              <div className="px-5 pb-5 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-4">
                {f.a}
              </div>
            </details>
          </Card>
        ))}
      </div>
    </div>
  );
};
