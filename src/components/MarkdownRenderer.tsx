import { Check, Copy } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { isValidExternalUrl, parseMarkdownBlocks } from '../utils/chatLogic';

function CodeBlock({ language, content }: { language: string; content: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-[#27332B] bg-[#101512]">
      <div className="flex items-center justify-between border-b border-[#27332B] px-3.5 py-2 text-xs text-[#A1ACA4]">
        <span className="font-mono">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code snippet"
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-[#A1ACA4] transition-colors hover:bg-white/6 hover:text-[#F5F7F4] cursor-pointer"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-[#B7FF45]" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 text-[13px] leading-relaxed text-[#E6ECE9] font-mono">
        <code>{content}</code>
      </pre>
    </div>
  );
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\[[^\]]+\]\([^)]+\)|`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let part = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${part++}`;

    if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        const [, label, rawUrl] = linkMatch;
        const cleanUrl = rawUrl.trim();
        if (isValidExternalUrl(cleanUrl)) {
          nodes.push(
            <a
              key={key}
              href={cleanUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#C8FF6B] underline decoration-[#B7FF45]/40 underline-offset-2 transition-colors hover:decoration-[#C8FF6B]"
            >
              {label}
            </a>
          );
        } else {
          nodes.push(label);
        }
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="rounded-md border border-[#27332B] bg-white/6 px-1.5 py-0.5 font-mono text-[0.875em] text-[#DDFCE7]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-[#F8FBFA]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*')) {
      nodes.push(
        <em key={key} className="italic text-[#D8E1DC]">
          {token.slice(1, -1)}
        </em>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export function MarkdownRenderer({ content }: { content: string }) {
  const blocks = parseMarkdownBlocks(content);

  return (
    <div className="space-y-3 text-[15px] leading-[1.68] text-[#DCE4E0] break-words">
      {blocks.map((block, index) => {
        const key = `blk-${index}`;
        switch (block.type) {
          case 'code':
            return <CodeBlock key={key} language={block.language} content={block.content} />;
          case 'heading': {
            if (block.level === 1) {
              return (
                <h2 key={key} className="pt-2 font-display text-xl font-semibold text-[#F4F8F6]">
                  {renderInline(block.text, key)}
                </h2>
              );
            }
            if (block.level === 2) {
              return (
                <h3 key={key} className="pt-1.5 font-display text-lg font-semibold text-[#F4F8F6]">
                  {renderInline(block.text, key)}
                </h3>
              );
            }
            return (
              <h4 key={key} className="pt-1 font-display text-[15.5px] font-semibold text-[#F5F7F4]">
                {renderInline(block.text, key)}
              </h4>
            );
          }
          case 'ul':
            return (
              <ul key={key} className="space-y-1.5 pl-5 list-disc marker:text-[#B7FF45]/80">
                {block.items.map((item, i) => (
                  <li key={`${key}-li-${i}`}>{renderInline(item, `${key}-li-${i}`)}</li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={key} className="space-y-1.5 pl-5 list-decimal marker:text-[#A1ACA4] marker:tabular-nums">
                {block.items.map((item, i) => (
                  <li key={`${key}-ol-${i}`}>{renderInline(item, `${key}-ol-${i}`)}</li>
                ))}
              </ol>
            );
          case 'blockquote':
            return (
              <blockquote
                key={key}
                className="rounded-xl border border-[#27332B] bg-white/[0.03] px-4 py-3 text-[#BAC6BF] italic"
              >
                {renderInline(block.text, key)}
              </blockquote>
            );
          case 'hr':
            return <hr key={key} className="my-4 border-[#27332B]" />;
          case 'paragraph':
          default:
            return (
              <p key={key} className="whitespace-pre-line">
                {renderInline(block.text, key)}
              </p>
            );
        }
      })}
    </div>
  );
}
