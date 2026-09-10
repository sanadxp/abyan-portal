import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const components = {
  h1: ({ children }: { children?: React.ReactNode }) => (
    <h1 className="text-xl font-bold text-[#d4d4d4] mb-3 mt-5 pb-2 border-b border-[#3e3e3e]">{children}</h1>
  ),
  h2: ({ children }: { children?: React.ReactNode }) => (
    <h2 className="text-lg font-bold text-[#d4d4d4] mb-2 mt-4 pb-1.5 border-b border-[#333333]">{children}</h2>
  ),
  h3: ({ children }: { children?: React.ReactNode }) => (
    <h3 className="text-base font-bold text-[#d4d4d4] mb-2 mt-3">{children}</h3>
  ),
  h4: ({ children }: { children?: React.ReactNode }) => (
    <h4 className="text-sm font-bold text-[#b8b8b8] mb-1 mt-2">{children}</h4>
  ),
  p: ({ children }: { children?: React.ReactNode }) => (
    <p className="text-sm leading-relaxed mb-3 last:mb-0">{children}</p>
  ),
  strong: ({ children }: { children?: React.ReactNode }) => (
    <strong className="font-bold text-[#d4d4d4]">{children}</strong>
  ),
  em: ({ children }: { children?: React.ReactNode }) => (
    <em className="italic text-[#b8b8b8]">{children}</em>
  ),
  ul: ({ children }: { children?: React.ReactNode }) => (
    <ul className="list-disc mr-5 mb-3 space-y-1 text-sm">{children}</ul>
  ),
  ol: ({ children }: { children?: React.ReactNode }) => (
    <ol className="list-decimal mr-5 mb-3 space-y-1 text-sm">{children}</ol>
  ),
  li: ({ children }: { children?: React.ReactNode }) => (
    <li className="leading-relaxed">{children}</li>
  ),
  blockquote: ({ children }: { children?: React.ReactNode }) => (
    <blockquote className="border-r-4 border-emerald-400 pr-4 py-2 mb-3 bg-[rgba(8,66,160,0.1)]/50 rounded-lg text-[#b8b8b8] text-sm">{children}</blockquote>
  ),
  code: ({ className, children }: { className?: string; children?: React.ReactNode }) => {
    const isBlock = className?.includes('language-');
    if (isBlock) {
      return (
        <pre className="bg-slate-800 text-green-300 p-4 rounded-xl mb-3 overflow-x-auto text-xs font-mono leading-relaxed">
          <code>{children}</code>
        </pre>
      );
    }
    return (
      <code className="bg-[#2a2a2a] text-[#87a9ff] px-1.5 py-0.5 rounded text-xs font-mono">{children}</code>
    );
  },
  table: ({ children }: { children?: React.ReactNode }) => (
    <div className="overflow-x-auto mb-3 rounded-xl border border-[#3e3e3e]">
      <table className="w-full text-sm border-collapse">{children}</table>
    </div>
  ),
  thead: ({ children }: { children?: React.ReactNode }) => (
    <thead className="bg-[#0842A0] text-white">{children}</thead>
  ),
  th: ({ children }: { children?: React.ReactNode }) => (
    <th className="px-3 py-2.5 text-right font-semibold text-xs">{children}</th>
  ),
  tbody: ({ children }: { children?: React.ReactNode }) => (
    <tbody className="divide-y divide-slate-100">{children}</tbody>
  ),
  tr: ({ children }: { children?: React.ReactNode }) => (
    <tr className="hover:bg-[#2a2a2a] transition-colors">{children}</tr>
  ),
  td: ({ children }: { children?: React.ReactNode }) => (
    <td className="px-3 py-2 text-right text-[#d4d4d4]">{children}</td>
  ),
  hr: () => <hr className="my-4 border-[#3e3e3e]" />,
  a: ({ href, children }: { href?: string; children?: React.ReactNode }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-[#87a9ff] hover:text-[#87a9ff] underline underline-offset-2">{children}</a>
  ),
};

export const MarkdownRenderer = ({ content }: { content: string }) => (
  <div className="advisor-response text-sm leading-relaxed text-[#d4d4d4]">
    <Markdown remarkPlugins={[remarkGfm]} components={components}>
      {content}
    </Markdown>
  </div>
);
