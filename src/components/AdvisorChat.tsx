import { useState, useRef, useEffect } from 'react';
import { Bot, Send, Loader2, Sparkles, BarChart3, Map, Lightbulb, Copy, FileText, Download, Check } from 'lucide-react';
import { sendAdvisorMessage, type AdvisorMessage } from '../lib/advisorApi';
import { MarkdownRenderer } from './MarkdownRenderer';

const STORAGE_KEY = 'abyan_advisor_chat';

function loadHistory(): AdvisorMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveHistory(msgs: AdvisorMessage[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(msgs.slice(-40)));
  } catch {
    /* ignore */
  }
}

const QUICK_ACTIONS = [
  { label: 'تحليل المشاريع المتعثرة', icon: BarChart3, prompt: 'قم بتحليل المشاريع المتعثرة في المحافظة واقترح إجراءات عملية لإعادة تشغيلها' },
  { label: 'توصيات لكل مديرية', icon: Map, prompt: 'قدم توصيات استراتيجية لكل مديرية من مديريات المحافظة بناءً على المشاريع الحالية والموارد المتاحة' },
  { label: 'مقارنة القطاعات', icon: Lightbulb, prompt: 'قم بمقارنة أداء القطاعات الست (FSL, INFRA, WASH, HUMAN, SOCIAL, GOV) وحدد أبرز الإنجازات والثغرات' },
];

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });
}

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob(['\ufeff' + content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function markdownToWordHtml(md: string): string {
  let html = md
    .replace(/^### (.+)$/gm, '<h3 style="font-size:16px;font-weight:bold;color:#047857;margin:12px 0 6px;">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 style="font-size:18px;font-weight:bold;color:#065f46;margin:16px 0 8px;border-bottom:1px solid #d1fae5;padding-bottom:4px;">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 style="font-size:22px;font-weight:bold;color:#064e3b;margin:20px 0 10px;">$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code style="background:#f1f5f9;padding:2px 6px;border-radius:4px;font-size:12px;">$1</code>')
    .replace(/^\> (.+)$/gm, '<blockquote style="border-right:4px solid #10b981;padding-right:12px;color:#64748b;background:#ecfdf5;padding:8px 12px;border-radius:8px;margin:8px 0;">$1</blockquote>')
    .replace(/^- (.+)$/gm, '<li style="margin:4px 0;">$1</li>')
    .replace(/^(\d+)\. (.+)$/gm, '<li style="margin:4px 0;">$2</li>');

  const lines = html.split('\n');
  const processed: string[] = [];
  let inTable = false;
  let isHeader = true;

  for (const line of lines) {
    if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
      if (line.includes('---')) { isHeader = false; continue; }
      if (!inTable) {
        processed.push('<table style="width:100%;border-collapse:collapse;margin:12px 0;font-size:13px;">');
        inTable = true;
        isHeader = true;
      }
      const cells = line.split('|').filter((c: string) => c.trim());
      const tag = isHeader ? 'th' : 'td';
      const bg = isHeader ? 'background:#059669;color:white;' : '';
      processed.push(`<tr>${cells.map((c: string) => `<${tag} style="border:1px solid #e2e8f0;padding:8px 12px;text-align:right;${bg}">${c.trim()}</${tag}>`).join('')}</tr>`);
    } else {
      if (inTable) { processed.push('</table>'); inTable = false; isHeader = true; }
      processed.push(line);
    }
  }
  if (inTable) processed.push('</table>');

  return processed.join('\n');
}

function exportToWord(content: string, timestamp: number) {
  const date = new Date(timestamp).toLocaleDateString('ar', { year: 'numeric', month: 'long', day: 'numeric' });
  const bodyHtml = markdownToWordHtml(content);
  const fullHtml = `<html dir="rtl" lang="ar"><head><meta charset="utf-8">
<style>
  body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; direction: rtl; color: #1e293b; line-height: 1.8; padding: 40px; }
  h1 { color: #064e3b; } h2 { color: #065f46; } h3 { color: #047857; }
  table { border-collapse: collapse; width: 100%; } th, td { border: 1px solid #d1d5db; padding: 8px 12px; text-align: right; }
  th { background: #059669; color: white; }
  blockquote { border-right: 4px solid #10b981; padding: 8px 12px; background: #ecfdf5; border-radius: 8px; }
  code { background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 12px; }
</style></head><body>
<div style="text-align:center;margin-bottom:24px;padding-bottom:16px;border-bottom:2px solid #059669;">
  <h1 style="margin:0;color:#064e3b;">أبين للتنمية — المستشار الاستراتيجي</h1>
  <p style="color:#64748b;margin:4px 0 0;">${date}</p>
</div>
${bodyHtml}
<div style="margin-top:32px;padding-top:12px;border-top:1px solid #e2e8f0;color:#94a3b8;font-size:11px;text-align:center;">
  تم التصدير من منصة أبين للتنمية — المستشار الاستراتيجي الذكي
</div>
</body></html>`;

  downloadFile(fullHtml, `advisor-response-${timestamp}.doc`, 'application/msword');
}

function exportToMarkdown(content: string, timestamp: number) {
  downloadFile(content, `advisor-response-${timestamp}.md`, 'text/markdown;charset=utf-8');
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  }
}

const ActionButtons = ({ content, timestamp }: { content: string; timestamp: number }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(content);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="flex items-center gap-1.5 mt-3 pt-2.5 border-t border-[#333333]">
      <button
        type="button"
        onClick={handleCopy}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all bg-[#2a2a2a] hover:bg-[rgba(8,66,160,0.1)] text-[#a1a1a1] hover:text-[#87a9ff] border border-[#333333] hover:border-[rgba(8,66,160,0.25)]"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-[#87a9ff]" /> : <Copy className="w-3.5 h-3.5" />}
        {copied ? 'تم النسخ' : 'نسخ'}
      </button>
      <button
        type="button"
        onClick={() => exportToWord(content, timestamp)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all bg-[#2a2a2a] hover:bg-blue-50 text-[#a1a1a1] hover:text-[#60a5fa] border border-[#333333] hover:border-blue-200"
      >
        <FileText className="w-3.5 h-3.5" />
        حفظ كـ Word
      </button>
      <button
        type="button"
        onClick={() => exportToMarkdown(content, timestamp)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all bg-[#2a2a2a] hover:bg-[rgba(192,132,252,0.12)] text-[#a1a1a1] hover:text-[#c084fc] border border-[#333333] hover:border-[rgba(192,132,252,0.25)]"
      >
        <Download className="w-3.5 h-3.5" />
        حفظ كـ Markdown
      </button>
    </div>
  );
};

export const AdvisorChat = () => {
  const [messages, setMessages] = useState<AdvisorMessage[]>(loadHistory);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    saveHistory(messages);
  }, [messages]);

  const send = async (text?: string) => {
    const msg = (text || input).trim();
    if (!msg || loading) return;

    const userMsg: AdvisorMessage = { role: 'user', content: msg, timestamp: Date.now() };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const reply = await sendAdvisorMessage(msg, messages);
      const assistantMsg: AdvisorMessage = { role: 'assistant', content: reply, timestamp: Date.now() };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (e) {
      const errMsg: AdvisorMessage = {
        role: 'assistant',
        content: `عذراً، حدث خطأ: ${e instanceof Error ? e.message : 'خطأ غير معروف'}`,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const clearChat = () => {
    setMessages([]);
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-12rem)] animate-in">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-l from-[#0a1929] to-[#0a1929] text-white p-6 mb-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-12 h-12 rounded-xl bg-[#252525]/20 flex items-center justify-center">
            <Bot className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl font-bold">المستشار الاستراتيجي الذكي</h2>
            <p className="text-[#87a9ff] text-sm">خبير في المشاريع التنموية والقطاعية لمحافظة أبين</p>
          </div>
        </div>
        <p className="text-[#a1a1a1] text-xs leading-relaxed max-w-2xl">
          يعتمد على بيانات المنصة الحية، ملفات المديريات، المنظمات المعتمدة، والأهداف الاستراتيجية لتقديم استشارات احترافية.
        </p>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto space-y-4 px-1 pb-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-[#71717a]">
            <div className="w-20 h-20 rounded-2xl bg-[rgba(8,66,160,0.1)] flex items-center justify-center mb-4">
              <Sparkles className="w-10 h-10 text-emerald-400" />
            </div>
            <p className="text-lg font-medium mb-2">مرحباً بك في المستشار الذكي</p>
            <p className="text-sm text-center max-w-md leading-relaxed">
              اطرح سؤالك حول المشاريع التنموية، تحليل المديريات، أو أي موضوع يتعلق بمحافظة أبين
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6 w-full max-w-2xl">
              {QUICK_ACTIONS.map((qa) => (
                <button
                  key={qa.label}
                  type="button"
                  onClick={() => send(qa.prompt)}
                  className="flex items-center gap-2 p-3 rounded-xl bg-[#252525] border border-[#3e3e3e] hover:border-emerald-300 hover:bg-[rgba(8,66,160,0.1)] transition-all text-right group"
                >
                  <qa.icon className="w-5 h-5 text-[#87a9ff] group-hover:scale-110 transition-transform flex-shrink-0" />
                  <span className="text-sm text-[#d4d4d4] group-hover:text-[#87a9ff]">{qa.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                msg.role === 'user'
                  ? 'bg-[#0842A0] text-white rounded-bl-sm'
                  : 'bg-[#252525] border border-[#3e3e3e] text-[#d4d4d4] rounded-br-sm'
              }`}
            >
              {msg.role === 'assistant' && (
                <div className="flex items-center gap-1.5 mb-2 pb-2 border-b border-[#333333]">
                  <Bot className="w-4 h-4 text-[#87a9ff]" />
                  <span className="text-xs font-semibold text-[#87a9ff]">المستشار الاستراتيجي</span>
                </div>
              )}
              {msg.role === 'user' ? (
                <div className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</div>
              ) : (
                <MarkdownRenderer content={msg.content} />
              )}
              <div className={`text-xs mt-2 ${msg.role === 'user' ? 'text-emerald-200' : 'text-[#71717a]'}`}>
                {formatTime(msg.timestamp)}
              </div>
              {msg.role === 'assistant' && <ActionButtons content={msg.content} timestamp={msg.timestamp} />}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-[#252525] border border-[#3e3e3e] rounded-2xl rounded-br-sm px-4 py-3">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-[#87a9ff]" />
                <span className="text-xs font-semibold text-[#87a9ff]">المستشار الاستراتيجي</span>
              </div>
              <div className="flex items-center gap-1.5 mt-2">
                <div className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce [animation-delay:0ms]" />
                <div className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce [animation-delay:150ms]" />
                <div className="w-2 h-2 bg-emerald-400 rounded-full animate-bounce [animation-delay:300ms]" />
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input area */}
      <div className="bg-[#252525] border border-[#3e3e3e] rounded-2xl p-3">
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="اكتب سؤالك هنا..."
            rows={1}
            className="flex-1 resize-none rounded-xl border border-[#3e3e3e] px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0842A0] focus:border-emerald-500 placeholder:text-[#71717a]"
            style={{ minHeight: '42px', maxHeight: '120px' }}
          />
          <button
            type="button"
            onClick={() => send()}
            disabled={!input.trim() || loading}
            className="flex-shrink-0 w-10 h-10 rounded-xl bg-[#0842A0] hover:bg-[#0a52b5] text-white flex items-center justify-center transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          </button>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={clearChat}
              className="flex-shrink-0 w-10 h-10 rounded-xl bg-[#2a2a2a] hover:bg-[#3c3c3c] text-[#a1a1a1] flex items-center justify-center transition-colors text-xs font-medium"
              title="مسح المحادثة"
            >
              جديد
            </button>
          )}
        </div>
        <p className="text-xs text-[#71717a] mt-2 px-1">
          المستشار يعتمد على بيانات المنصة ويعمل بالذكاء الاصطناعي. الردود قد تحتوي على أخطاء — تحقق من المعلومات الحساسة.
        </p>
      </div>
    </div>
  );
};
