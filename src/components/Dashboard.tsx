import { useMemo, useState } from 'react';
import { Newspaper, ArrowLeft } from 'lucide-react';
import type { NewsPost } from '../data/news';
import { newsMediaUrl } from '../lib/newsApi';
import { Card } from './ui';

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });

export const HomeView = ({
  news,
  onOpenNews,
}: {
  news: NewsPost[];
  onOpenNews: (id: string) => void;
}) => {
  const [cat, setCat] = useState('الكل');
  const categories = useMemo(
    () => ['الكل', ...Array.from(new Set(news.map((n) => n.category).filter(Boolean)))],
    [news],
  );
  const filtered = useMemo(
    () => (cat === 'الكل' ? news : news.filter((n) => n.category === cat)),
    [news, cat],
  );

  return (
    <div className="space-y-6 animate-in">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0a1929] to-[#0a1929] text-white p-8 sm:p-12">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#252525]/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
        <div className="relative z-10 flex flex-col sm:flex-row items-center gap-8">
          <div className="flex-1 max-w-2xl">
            <span className="badge inline-block bg-[rgba(8,66,160,0.1)]0/20 text-[#87a9ff] border border-[rgba(8,66,160,0.4)] mb-4 px-2.5 py-1 text-xs font-semibold rounded-full">
              الخطة الاستراتيجية 2026 - 2031
            </span>
            <h1 className="text-3xl sm:text-5xl font-bold mb-4 leading-tight">
              نحو تنمية مستدامة ومستقبل واعد لمحافظة أبين
            </h1>
            <p className="text-[#b8b8b8] text-lg mb-8 leading-relaxed">
              منصة رقمية لربط المانحين بالاحتياجات الفعلية والمشاريع المتعثرة، لضمان استجابة تنموية شفافة، عادلة، وموجهة بالبيانات.
            </p>
          </div>
          <div className="shrink-0">
            <div className="logo-shimmer relative overflow-hidden rounded-2xl bg-[#252525]/10 p-3 ring-1 ring-white/20">
              <img
                src="/logos/333.jpg"
                alt="شعار الجهة الداعمة"
                loading="lazy"
                className="h-40 w-auto max-w-full object-contain"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-[#d4d4d4] flex items-center gap-2">
            <Newspaper className="w-6 h-6 text-[#87a9ff]" />
            آخر المستجدات
          </h2>
          <p className="text-sm text-[#b8b8b8] mt-1">أحدث الإعلانات والمشاريع والفعاليات في محافظة أبين.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                cat === c ? 'bg-[#0842A0] text-white' : 'bg-[#2a2a2a] text-[#b8b8b8] hover:bg-[#3c3c3c]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((p) => (
          <Card
            key={p.id}
            className="overflow-hidden hover:bg-[#2a2a2a] transition-shadow cursor-pointer group"
            onClick={() => onOpenNews(p.id)}
          >
            <div className="relative h-44 bg-[#2a2a2a] overflow-hidden">
              {p.image ? (
                <img
                  src={newsMediaUrl(p.id, 'image')}
                  alt={p.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  loading="lazy"
                />
              ) : p.video ? (
                <video
                  src={newsMediaUrl(p.id, 'video')}
                  className="w-full h-full object-cover"
                  muted
                  playsInline
                  preload="metadata"
                />
              ) : (
                <div className={`w-full h-full flex items-center justify-center ${p.accent}`}>
                  <Newspaper className="w-10 h-10 opacity-60" />
                </div>
              )}
              {p.pinned && (
                <span className="absolute top-2 right-2 inline-flex items-center gap-1 bg-[rgba(251,191,36,0.12)]0 text-white text-xs font-semibold px-2 py-1 rounded-full">
                  مثبّت
                </span>
              )}
            </div>
            <div className="p-5">
              <div className="flex items-center justify-between mb-2">
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${p.accent}`}>{p.category}</span>
                <span className="text-xs text-[#71717a]">{fmt(p.date)}</span>
              </div>
              <h3 className="text-lg font-bold text-[#d4d4d4] leading-snug mb-2 line-clamp-2">{p.title}</h3>
              <p className="text-sm text-[#b8b8b8] leading-relaxed line-clamp-3">{p.excerpt}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-[#87a9ff] group-hover:gap-2 transition-all">
                اقرأ المزيد
                <ArrowLeft className="w-4 h-4" />
              </span>
            </div>
          </Card>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="text-center text-[#71717a] py-12">لا توجد مستجدات لعرضها.</div>
      )}
    </div>
  );
};
