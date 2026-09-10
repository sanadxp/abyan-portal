import { districts } from '../data/districts';
import { statsByName } from '../data/districtStats';
import { formatNum } from '../data/meta';
import {
  BarChart3,
  Ruler,
  MapPin,
  Users,
  Mars,
  Venus,
  GraduationCap,
  Sprout,
  Anchor,
  HeartHandshake,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface Props {
  districtId: string;
}

const swotCards = [
  { key: 'strengths', label: 'نقاط القوة', icon: '🌟', cls: 'border-emerald-300 bg-[rgba(8,66,160,0.1)] text-emerald-900' },
  { key: 'weaknesses', label: 'نقاط الضعف', icon: '⚠️', cls: 'border-rose-300 bg-rose-50 text-rose-900' },
  { key: 'opportunities', label: 'الفرص', icon: '🚀', cls: 'border-sky-300 bg-sky-50 text-sky-900' },
  { key: 'threats', label: 'التهديدات', icon: '🌩️', cls: 'border-[rgba(251,191,36,0.3)] bg-[rgba(251,191,36,0.12)] text-amber-900' },
] as const;

function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#333333] bg-[#2a2a2a] p-3 text-center">
      <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-[rgba(8,66,160,0.15)] text-[#87a9ff]">
        <Icon className="w-5 h-5" />
      </div>
      <p className="text-[11px] text-[#b8b8b8]">{label}</p>
      <p className="text-sm font-bold text-[#d4d4d4] tabular-nums">{value}</p>
    </div>
  );
}

export default function DistrictView({ districtId }: Props) {
  const district = districts.find((d) => d.id === districtId);
  if (!district) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-rose-700">
        تعذّر العثور على بيانات المديرية المطلوبة.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl">
        {district.heroImage ? (
          <img
            src={district.heroImage}
            alt={district.name}
            className="h-32 w-full object-cover sm:h-40"
            loading="lazy"
          />
        ) : (
          <div className="flex h-32 w-full items-center justify-center bg-gradient-to-l from-[#0a1929] to-[#0a1929] text-2xl font-bold text-white">
            {district.name}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <div className="absolute bottom-0 right-0 p-4">
          <p className="text-xs font-medium text-white/80">محافظة أبين · اليمن</p>
          <h1 className="text-2xl font-extrabold text-white drop-shadow sm:text-3xl">
            مديرية {district.name}
          </h1>
        </div>
      </div>

      {/* Blurb */}
      <section className="rounded-2xl border border-[#3e3e3e] bg-[#252525] p-6 leading-8 text-[#d4d4d4] sm:p-8">
        <h2 className="mb-3 text-xl font-bold text-slate-900">نبذة تعريفية</h2>
        <p className="whitespace-pre-line">{district.blurb}</p>
      </section>

      {/* Gallery */}
      {district.gallery && district.gallery.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold text-slate-900">معرض الصور</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {district.gallery.map((img) => (
              <figure key={img.src} className="overflow-hidden rounded-xl border border-[#3e3e3e] bg-[#252525]">
                <img
                  src={img.src}
                  alt={district.name}
                  className="h-40 w-full object-cover"
                  loading="lazy"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
                <figcaption className="px-2 py-1 text-[11px] leading-snug text-[#b8b8b8]">
                  مصدر: {img.credit}
                </figcaption>
              </figure>
            ))}
          </div>
          <p className="mt-2 text-xs text-[#71717a]">
            الصور مرخّصة بموجب رخص المشاع الإبداعي (Openverse) وقد لا تُمثّل المديرية بدقة؛ يمكن استبدالها بمواد محلية.
          </p>
        </section>
      )}

      {/* Economic resources */}
      <section className="rounded-2xl border border-[rgba(8,66,160,0.25)] bg-[rgba(8,66,160,0.08)] p-6 sm:p-8">
        <h2 className="mb-3 flex items-center gap-2 text-xl font-bold text-emerald-900">
          <span>💡</span> الموارد والمصادر الاقتصادية
        </h2>
        <p className="whitespace-pre-line leading-8 text-emerald-900/90">{district.economicResources}</p>
      </section>

      {/* Statistical data */}
      {(() => {
        const st = statsByName.get(district.name);
        if (!st) return null;
        return (
          <section className="rounded-2xl border border-[rgba(8,66,160,0.25)] bg-[#252525] p-6 sm:p-8">
            <h2 className="mb-4 flex items-center gap-2 text-xl font-bold text-emerald-900">
              <BarChart3 className="w-5 h-5" /> البيانات الإحصائية
            </h2>
            <div className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-[rgba(8,66,160,0.1)] px-3 py-1 text-xs font-medium text-[#87a9ff]">
              <MapPin className="w-3.5 h-3.5" /> الطبيعة الجغرافية: {st.nature}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              <Stat icon={Users} label="عدد السكان" value={formatNum(st.population)} />
              <Stat icon={Mars} label="الذكور" value={formatNum(st.males)} />
              <Stat icon={Venus} label="الإناث" value={formatNum(st.females)} />
              <Stat icon={GraduationCap} label="الطلاب" value={formatNum(st.students)} />
              <Stat icon={Sprout} label="المزارعون" value={formatNum(st.farmers)} />
              <Stat icon={Anchor} label="الصيادون" value={formatNum(st.fishermen)} />
              <Stat icon={HeartHandshake} label="النازحون (تقريبي)" value={formatNum(st.displaced)} />
              <Stat icon={Ruler} label="المساحة" value={`${formatNum(st.area)} كم²`} />
            </div>
            <p className="mt-3 text-xs text-[#71717a]">المصدر: البيانات الإحصائية عن محافظة أبين ومديرياتها.</p>
          </section>
        );
      })()}

      {/* SWOT */}
      <section>
        <h2 className="mb-3 text-xl font-bold text-slate-900">تحليل الوضع الراهن (SWOT)</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {swotCards.map((c) => (
            <div key={c.key} className={`rounded-2xl border p-5 ${c.cls}`}>
              <h3 className="mb-2 flex items-center gap-2 text-lg font-bold">
                <span>{c.icon}</span> {c.label}
              </h3>
              <p className="leading-7">{district.swot[c.key]}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-[#71717a]">
          مستخلص من وثيقة «تحليل الوضع الراهن SWOT لكل مديريات محافظة أبين» وإصدارات الموارد الاقتصادية، مع صياغة ملائمة لكل مديرية.
        </p>
      </section>
    </div>
  );
}
