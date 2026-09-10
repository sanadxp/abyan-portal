import { useEffect, useState, type KeyboardEvent } from 'react';
import { Newspaper, ArrowLeft } from 'lucide-react';
import type { NewsPost } from '../data/news';

const AUTOPLAY_MS = 6000;

function usePrefersReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduce(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return reduce;
}

interface BriefTickerProps {
  posts: NewsPost[];
  onSelect: (post: NewsPost) => void;
  intervalMs?: number;
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });

export default function BriefTicker({ posts, onSelect, intervalMs = AUTOPLAY_MS }: BriefTickerProps) {
  const count = posts.length;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduceMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (count > 0 && index >= count) setIndex(0);
  }, [count, index]);

  // مؤقّت JS قابل للإيقاف — منفصل عن حركة CSS لتفادي أي تعطّل أو انحراف
  useEffect(() => {
    if (reduceMotion || paused || count <= 1) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % count), intervalMs);
    return () => window.clearInterval(id);
  }, [reduceMotion, paused, count, intervalMs]);

  if (count === 0) return null;

  const current = posts[index];
  if (!current) return null;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(current);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setIndex((i) => (i - 1 + count) % count);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setIndex((i) => (i + 1) % count);
    }
  };

  return (
    <div className="no-print bg-[rgba(8,66,160,0.08)] border-t border-emerald-100/80">
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelect(current)}
        onKeyDown={onKeyDown}
        aria-label="آخر المستجدات — اضغط لعرض التفاصيل"
        className="relative h-11 flex items-center gap-3 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[#0842A0]"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={() => setPaused(false)}
      >
        <span className="flex items-center gap-1.5 text-[#87a9ff] font-semibold whitespace-nowrap text-sm">
          <Newspaper className="w-4 h-4" />
          <span className="hidden sm:inline">آخر المستجدات</span>
        </span>

        <div className="relative flex-1 self-stretch overflow-hidden" aria-hidden="true">
          {posts.map((p, i) => (
            <div
              key={p.id}
              className={`absolute inset-0 flex items-center gap-2 transition-all duration-500 ease-out ${
                reduceMotion ? '!transition-none' : ''
              } ${i === index ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1 pointer-events-none'}`}
            >
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${p.accent}`}>{p.category}</span>
              <span className="text-xs text-[#71717a] tabular-nums whitespace-nowrap">{fmt(p.date)}</span>
              <span className="text-sm text-[#d4d4d4] truncate">{p.title}</span>
              <button
                type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(current);
                  }}
                className="shrink-0 text-xs font-semibold text-[#87a9ff] inline-flex items-center gap-0.5 hover:gap-1.5 transition-all rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0842A0]"
              >
                باقي التفاصيل
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <ArrowLeft className="w-4 h-4 text-[#87a9ff] shrink-0" aria-hidden />

        {!reduceMotion && (
          <div
            key={index}
            className="absolute bottom-0 right-0 left-0 h-0.5 bg-[rgba(8,66,160,0.1)]0/70 origin-right"
            style={{
              animation: `tickerProgress ${intervalMs}ms linear`,
              animationPlayState: paused ? 'paused' : 'running',
            }}
          />
        )}
      </div>

      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {`${current.category} — ${fmt(current.date)}: ${current.title}`}
      </span>
    </div>
  );
}
