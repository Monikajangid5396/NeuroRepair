import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check, Copy } from 'lucide-react';
import { isSafeExternalUrl } from '../../lib/security/sensitiveData';

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="my-3 rounded-lg border border-[var(--nr-border)] bg-[var(--nr-bg)] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[var(--nr-bg-subtle)] border-b border-[var(--nr-border)]">
        <span className="text-[11px] font-mono text-[var(--nr-fg-muted)]">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code block"
          className="inline-flex items-center gap-1 text-[11px] text-[var(--nr-fg-muted)] hover:text-[var(--nr-fg)] cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-xs leading-relaxed font-mono text-[var(--nr-fg)]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownContent({ content }: { content: string }) {
  return (
    <div className="text-sm leading-relaxed text-[var(--nr-fg)] space-y-2.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-1 [&_h1]:text-base [&_h1]:font-semibold [&_h2]:text-sm [&_h2]:font-semibold [&_h3]:text-sm [&_h3]:font-semibold [&_a]:text-[var(--nr-accent)] [&_a]:underline [&_blockquote]:pl-3 [&_blockquote]:border-l [&_blockquote]:border-[var(--nr-border-strong)] [&_blockquote]:text-[var(--nr-fg-muted)]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a({ href, children }) {
            const safe = Boolean(href && isSafeExternalUrl(href));
            if (!safe) {
              return <span className="text-[var(--nr-fg-muted)] underline decoration-dotted">{children}</span>;
            }
            return (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            );
          },
          table({ children }) {
            return (
              <div className="my-3 overflow-x-auto rounded-lg border border-[var(--nr-border)]">
                <table className="w-full text-xs text-left border-collapse">{children}</table>
              </div>
            );
          },
          th({ children }) {
            return (
              <th className="px-3 py-2 font-semibold bg-[var(--nr-bg-subtle)] border-b border-[var(--nr-border)] text-[var(--nr-fg)]">
                {children}
              </th>
            );
          },
          td({ children }) {
            return (
              <td className="px-3 py-2 border-b border-[var(--nr-border)]/60 text-[var(--nr-fg-secondary)] align-top">
                {children}
              </td>
            );
          },
          code({ className, children, ...props }) {
            const match = /language-(\w+)/.exec(className || '');
            const text = String(children).replace(/\n$/, '');
            if (match || text.includes('\n')) {
              return <CodeBlock language={match?.[1] || 'text'} code={text} />;
            }
            return (
              <code
                className="px-1.5 py-0.5 rounded bg-[var(--nr-bg-subtle)] border border-[var(--nr-border)] font-mono text-[12px] text-[var(--nr-fg)]"
                {...props}
              >
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
