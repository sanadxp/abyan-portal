import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Search,
  Download,
  Eye,
  CalendarDays,
  HardDrive,
  File,
} from 'lucide-react';
import { Card, Badge, Button, Modal, inputCls, useDebounced } from './ui';
import { listPublications, fileUrl, type Publication } from '../lib/publicationsApi';

function formatBytes(n: number) {
  if (!n) return '0 KB';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
  } catch {
    return iso;
  }
}

function DesignedCover({ pub }: { pub: Publication }) {
  const ext = (pub.originalName.split('.').pop() || 'ملف').toUpperCase();
  return (
    <div className="relative h-44 w-full overflow-hidden rounded-t-2xl bg-gradient-to-l from-[#0a1929] to-[#0a1929]">
      <div className="absolute -left-6 -top-6 text-white opacity-10">
        <BookOpen className="h-40 w-40" />
      </div>
      <div className="absolute inset-y-0 right-0 w-2 bg-black/10" />
      <span className="absolute left-3 top-3 rounded-md bg-[#252525]/20 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur">
        {ext}
      </span>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="flex h-20 w-16 flex-col items-center justify-center rounded-md border border-white/25 bg-[#252525]/15 backdrop-blur">
          <BookOpen className="h-8 w-8 text-white" />
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/50 to-transparent p-3">
        <p className="line-clamp-2 text-sm font-bold leading-snug text-white">{pub.title}</p>
      </div>
    </div>
  );
}

function PublicationCover({ pub }: { pub: Publication }) {
  if (pub.mimeType.startsWith('image/')) {
    return (
      <img src={fileUrl(pub.id, true)} alt={pub.title} className="h-44 w-full rounded-t-2xl object-cover" loading="lazy" />
    );
  }
  return <DesignedCover pub={pub} />;
}

export default function PublicationsView() {
  const [all, setAll] = useState<Publication[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [preview, setPreview] = useState<Publication | null>(null);

  const debouncedQuery = useDebounced(query, 250);

  useEffect(() => {
    let alive = true;
    listPublications()
      .then((data) => { if (alive) setAll(data); })
      .catch((e) => { if (alive) setError(e instanceof Error ? e.message : 'تعذر تحميل الإصدارات'); })
      .finally(() => { if (alive) setReady(true); });
    return () => { alive = false; };
  }, []);

  const categories = useMemo(
    () => Array.from(new Set(all.map((p) => (p.category || '').trim()).filter(Boolean))),
    [all],
  );

  const displayed = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return all.filter((p) => {
      if (category && (p.category || '').trim() !== category) return false;
      if (!q) return true;
      return `${p.title} ${p.category} ${p.description}`.toLowerCase().includes(q);
    });
  }, [all, debouncedQuery, category]);

  const canPreview = (p: Publication) => p.mimeType === 'application/pdf' || p.mimeType.startsWith('image/');

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-[#0a1929] to-[#0a1929] p-8 text-white">
        <div className="absolute -left-10 -top-10 opacity-10">
          <BookOpen className="w-48 h-48" />
        </div>
        <div className="relative">
          <div className="flex items-center gap-3 mb-2">
            <span className="w-11 h-11 rounded-2xl bg-[#252525]/15 backdrop-blur flex items-center justify-center">
              <BookOpen className="w-6 h-6" />
            </span>
            <h1 className="text-2xl font-bold">الإصدارات الرسمية</h1>
          </div>
          <p className="text-[#a1a1a1]/90 max-w-2xl">
            الكتب الرسمية، إصدارات الخطط التنموية، تقارير المسوحات وتقارير الأمن الغذائي وغيرها من الإصدارات
            الرسمية للمحافظة. تصفّح وحمّل الوثائق بسهولة.
          </p>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-[#71717a]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث في العناوين والتصنيفات والوصف..."
            className={`${inputCls} pr-10`}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCategory(null)}
            className={`px-3 py-1.5 text-sm rounded-full border transition ${
              category === null
                ? 'bg-[#0842A0] text-white border-emerald-600'
                : 'bg-[#252525] text-[#a1a1a1] border-[#3e3e3e] hover:bg-[#2a2a2a]'
            }`}
          >
            الكل
          </button>
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c === category ? null : c)}
              className={`px-3 py-1.5 text-sm rounded-full border transition ${
                category === c
                  ? 'bg-[#0842A0] text-white border-emerald-600'
                  : 'bg-[#252525] text-[#a1a1a1] border-[#3e3e3e] hover:bg-[#2a2a2a]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="text-center text-[#ffb4ab] py-10">{error}</div>
      )}

      {ready && !error && displayed.length === 0 && (
        <div className="text-center text-[#a1a1a1] py-16">
          <File className="w-12 h-12 mx-auto mb-3 text-[#52525b]" />
          <p>لا توجد إصدارات مطابقة لبحثك.</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {!ready &&
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-44 rounded-2xl bg-[#2a2a2a] animate-pulse" />
          ))}
        {displayed.map((p) => {
          return (
            <Card key={p.id} className="flex flex-col overflow-hidden hover:-translate-y-1 hover:bg-[#2a2a2a]">
              <PublicationCover pub={p} />
              <div className="flex flex-1 flex-col p-5">
                <h3 className="font-bold text-[#d4d4d4] leading-snug line-clamp-2">{p.title}</h3>
                {p.category && (
                  <Badge variant="primary" className="mt-2 w-fit">
                    {p.category}
                  </Badge>
                )}

                {p.description && (
                  <p className="text-sm text-[#a1a1a1] mt-3 line-clamp-3 leading-relaxed">{p.description}</p>
                )}

                <div className="flex items-center gap-4 text-xs text-[#71717a] mt-3">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="w-3.5 h-3.5" />
                    {formatDate(p.uploadedAt)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <HardDrive className="w-3.5 h-3.5" />
                    {formatBytes(p.sizeBytes)}
                  </span>
                </div>

                <div className="flex gap-2 mt-4 pt-3 border-t border-[#333333]">
                  {canPreview(p) ? (
                    <Button variant="outline" icon={Eye} onClick={() => setPreview(p)} className="flex-1">
                      معاينة
                    </Button>
                  ) : (
                    <span className="flex-1" />
                  )}
                  <a
                    href={fileUrl(p.id, false)}
                    className="flex-1"
                    download
                  >
                    <Button variant="primary" icon={Download} className="w-full">
                      تنزيل
                    </Button>
                  </a>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Modal open={!!preview} onClose={() => setPreview(null)} title={preview?.title || ''} size="xl">
        {preview && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-sm text-[#a1a1a1]">
              <span>{preview.category}</span>
              <a href={fileUrl(preview.id, false)} download>
                <Button variant="primary" icon={Download}>
                  تنزيل الملف
                </Button>
              </a>
            </div>
            {preview.mimeType === 'application/pdf' ? (
              <iframe
                src={fileUrl(preview.id, true)}
                title={preview.title}
                className="w-full h-[70vh] rounded-xl border border-[#3e3e3e]"
              />
            ) : preview.mimeType.startsWith('image/') ? (
              <img
                src={fileUrl(preview.id, true)}
                alt={preview.title}
                className="max-h-[70vh] mx-auto rounded-xl border border-[#3e3e3e]"
              />
            ) : (
              <div className="text-center text-[#a1a1a1] py-16">
                <File className="w-12 h-12 mx-auto mb-3 text-[#52525b]" />
                <p>معاينة هذا النوع غير متاحة داخل المتصفح. استخدم زر التنزيل لفتح الملف.</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
