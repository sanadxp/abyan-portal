import { useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, Newspaper, Pin } from 'lucide-react';
import { getNews, newsMediaUrl, type NewsPost } from '../lib/newsApi';
import { Button } from './ui';

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });

export const NewsDetailView = ({ id, onBack }: { id: string; onBack: () => void }) => {
  const [post, setPost] = useState<NewsPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    getNews(id)
      .then(setPost)
      .catch((e) => setError(e instanceof Error ? e.message : 'تعذر التحميل'))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <div className="space-y-6 animate-in">
      <Button variant="ghost" icon={ArrowRight} onClick={onBack} className="text-[#a1a1a1]">
        رجوع
      </Button>

      {loading && (
        <div className="flex flex-col items-center justify-center py-32 text-[#71717a]">
          <div className="w-10 h-10 border-4 border-[rgba(8,66,160,0.25)] border-t-[#0842A0] rounded-full animate-spin mb-4" />
          <p className="text-sm">جارٍ تحميل الخبر...</p>
        </div>
      )}

      {!loading && error && (
        <div className="flex flex-col items-center justify-center py-32 text-[#ffb4ab]">
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      {!loading && post && (
        <article className="bg-[#252525] rounded-3xl border border-[#3e3e3e] overflow-hidden">
          <div className="relative h-64 sm:h-80 bg-[#2a2a2a]">
            {post.video ? (
              <video src={newsMediaUrl(post.id, 'video')} className="w-full h-full object-cover" controls playsInline />
            ) : post.image ? (
              <img src={newsMediaUrl(post.id, 'image')} alt={post.title} className="w-full h-full object-cover" />
            ) : (
              <div className={`w-full h-full flex items-center justify-center ${post.accent}`}>
                <Newspaper className="w-16 h-16 opacity-60" />
              </div>
            )}
            {post.pinned && (
              <span className="absolute top-3 right-3 inline-flex items-center gap-1 bg-[rgba(251,191,36,0.12)]0 text-white text-xs font-semibold px-2.5 py-1 rounded-full">
                <Pin className="w-3 h-3" /> مثبّت
              </span>
            )}
          </div>

          <div className="p-6 sm:p-8 max-w-3xl mx-auto">
            <div className="flex items-center gap-3 mb-4">
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${post.accent}`}>{post.category}</span>
              <span className="inline-flex items-center gap-1.5 text-xs text-[#71717a]">
                <CalendarDays className="w-3.5 h-3.5" />
                {fmt(post.date)}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-[#d4d4d4] leading-snug mb-4">{post.title}</h1>

            {post.excerpt && (
              <p className="text-base text-[#a1a1a1] leading-relaxed mb-6 border-r-4 border-[rgba(8,66,160,0.25)] pr-4">
                {post.excerpt}
              </p>
            )}

            <div className="text-[#d4d4d4] leading-loose whitespace-pre-line text-[15px]">{post.body}</div>
          </div>
        </article>
      )}
    </div>
  );
};
