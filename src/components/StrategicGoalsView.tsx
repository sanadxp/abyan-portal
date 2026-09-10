import { Target, Sprout, Building2, Droplets, HeartPulse, Users, Landmark } from 'lucide-react';
import { Card } from './ui';
import { PILLARS } from '../data/meta';

const ICONS: Record<string, typeof Sprout> = {
  Sprout,
  Building2,
  Droplets,
  HeartPulse,
  Users,
  Landmark,
};

const VISION =
  'تمثّل الخطة الاستراتيجية لمحافظة أبين (2026–2031) خارطة طريق لتحقيق تنمية شاملة ومستدامة، ترتكز على ستة قطاعات متكاملة تستجيب لأولويات المجتمع المحلي وتعزز الصمود أمام التحديات.';

const DESCRIPTIONS: Record<string, string> = {
  FSL: 'تعزيز الأمن الغذائي عبر دعم الزراعة المستدامة وتنويع سلاسل الإمداد وسبل العيش الكريمة للأسر الريفية.',
  INFRA: 'تطوير بنية تحتية مرنة للطاقة والطرق والاتصالات لتمكين النمو الاقتصادي وخدمات المجتمع.',
  WASH: 'تحسين الوصول للمياه النظيفة والإصحاح البيئي وحماية الموارد الطبيعية لبيئة صحية مستدامة.',
  HUMAN: 'الاستثمار في التعليم والصحة والحماية الاجتماعية لبناء رأس مال بشري قادر على قيادة التنمية.',
  SOCIAL: 'تعزيز الحماية الاجتماعية ودمج النازحين وتمكين الفئات الأشد احتياجاً ضمن مجتمع متماسك.',
  GOV: 'تعزيز الحوكمة المحلية وسيادة القانون والمشاركة المجتمعية لضمان شفافية وكفاءة إدارة المشاريع.',
};

export const StrategicGoalsView = () => {
  return (
    <div className="space-y-6 animate-in">
      <div className="rounded-2xl bg-gradient-to-l from-emerald-600 to-teal-600 text-white p-8">
        <div className="flex items-center gap-3 mb-3">
          <Target className="w-7 h-7" />
          <h2 className="text-2xl font-bold">الأهداف الاستراتيجية 2026–2031</h2>
        </div>
        <p className="text-emerald-50 leading-relaxed max-w-3xl">{VISION}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {PILLARS.map((p, i) => {
          const Icon = ICONS[p.icon] ?? Target;
          return (
            <Card key={p.id} className={`p-5 border-t-4 ${p.border}`}>
              <div className="flex items-center gap-3 mb-3">
                <span className={`inline-flex items-center justify-center w-11 h-11 rounded-xl ${p.bg} ${p.color}`}>
                  <Icon className="w-5 h-5" />
                </span>
                <span className="text-xs font-bold text-slate-400 tabular-nums">الهدف {i + 1}</span>
              </div>
              <h3 className="text-base font-bold text-slate-800 leading-snug mb-2">{p.name}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{DESCRIPTIONS[p.id] ?? ''}</p>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
