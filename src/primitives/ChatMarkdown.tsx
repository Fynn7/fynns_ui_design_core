import {
  Fragment,
  useMemo,
  type ReactNode,
} from "react";
import { CodeBlock } from "./CodeBlock";
import { applyStreamingTail } from "./chatStreamingTail";
import {
  parseChatMarkdown,
  type MdBlock,
  type MdInline,
  type MdListItem,
} from "./chatMarkdown/parse";
import { join } from "./internal/join";
import type { FynnsNamed } from "./internal/elementTypeName";

export type ChatMarkdownProps = {
  /** Markdown / GFM-subset source (caller owns streaming token append). */
  source: string;
  className?: string;
  /** Copy control on fenced `CodeBlock`s. @default "Copy" */
  copyAriaLabel?: string;
  /**
   * Streaming tail cue — wrap the last glyph (ChatMessage injects this when
   * the markdown host is the last body unit).
   */
  showCursor?: boolean;
  /**
   * Per-word fade for newly mounted text while the caller appends tokens.
   * Existing words stay in stable inline spans and do not replay. Set `true`
   * only while streaming; completed messages render plain text again.
   * @default false
   */
  reveal?: boolean;
};

/** Allow http(s), mailto, hash, and relative paths; drop javascript:/data:/…. */
function safeHref(href: string): string | undefined {
  const t = href.trim();
  if (!t) return undefined;
  if (/^(https?:|mailto:|#|\/|\.\/|\.\.\/)/i.test(t)) return t;
  if (/^[a-z][a-z0-9+.-]*:/i.test(t)) return undefined;
  return t;
}

/**
 * Split a text run into whitespace-preserving word spans. Keys are local to
 * the run: appending tokens keeps every earlier word's DOM node, so its fade
 * does not replay. Punctuation stays attached to its word.
 */
function renderRevealWords(value: string): ReactNode[] {
  const out: ReactNode[] = [];
  let word = 0;
  for (const part of value.split(/(\s+)/)) {
    if (!part) continue;
    if (/^\s+$/.test(part)) {
      out.push(part);
      continue;
    }
    const index = word;
    word += 1;
    out.push(
      <span key={`w${index}`} className="fynns-chat-stream-word">
        {part}
      </span>,
    );
  }
  return out;
}

function renderInlines(nodes: MdInline[], reveal = false): ReactNode {
  return nodes.map((node, i) => {
    switch (node.type) {
      case "text":
        return reveal ? (
          <Fragment key={i}>{renderRevealWords(node.value)}</Fragment>
        ) : (
          <span key={i}>{node.value}</span>
        );
      case "code":
        return <code key={i}>{node.value}</code>;
      case "strong":
        return <strong key={i}>{renderInlines(node.children, reveal)}</strong>;
      case "em":
        return <em key={i}>{renderInlines(node.children, reveal)}</em>;
      case "del":
        return <del key={i}>{renderInlines(node.children, reveal)}</del>;
      case "link": {
        const href = safeHref(node.href);
        if (!href) {
          return (
            <span key={i}>{renderInlines(node.children, reveal)}</span>
          );
        }
        return (
          <a
            key={i}
            href={href}
            title={node.title}
            target="_blank"
            rel="noopener noreferrer"
          >
            {renderInlines(node.children, reveal)}
          </a>
        );
      }
      case "br":
        return <br key={i} />;
      default:
        return null;
    }
  });
}

function HeadingTag({
  depth,
  children,
}: {
  depth: 1 | 2 | 3 | 4 | 5 | 6;
  children: ReactNode;
}) {
  const Tag = `h${depth}` as "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
  return (
    <Tag className={`fynns-chat-markdown-h fynns-chat-markdown-h${depth}`}>
      {children}
    </Tag>
  );
}

/**
 * Chat bubble Markdown / GFM subset → keep-set nodes (inline `code` pill,
 * fenced `CodeBlock`, plain ul/ol). GFM `- [ ]` / `- [x]` become ordinary
 * list items (label only — no interactive Checkbox). Use via
 * `ChatMessage markdown` or as an explicit child.
 */
export function ChatMarkdown({
  source,
  className,
  copyAriaLabel = "Copy",
  showCursor = false,
  reveal = false,
}: ChatMarkdownProps) {
  const blocks = useMemo(() => parseChatMarkdown(source), [source]);

  if (blocks.length === 0) return null;

  const renderItem = (item: MdListItem, liKey: string) => (
    <li key={liKey} className="fynns-chat-markdown-li">
      {renderInlines(item.children, reveal)}
    </li>
  );

  const renderBlocks = (nodes: MdBlock[], keyPrefix: string): ReactNode[] =>
    nodes.map((block, i) => {
      const key = `${keyPrefix}-${i}`;
      switch (block.type) {
        case "paragraph":
          return (
            <p key={key} className="fynns-chat-markdown-p">
              {renderInlines(block.children, reveal)}
            </p>
          );
        case "heading":
          return (
            <HeadingTag key={key} depth={block.depth}>
              {renderInlines(block.children, reveal)}
            </HeadingTag>
          );
        case "code":
          return (
            <CodeBlock
              key={key}
              variant="plain"
              language={block.language || undefined}
              code={block.value}
              copyAriaLabel={copyAriaLabel}
            />
          );
        case "blockquote":
          return (
            <blockquote key={key} className="fynns-chat-markdown-quote">
              {renderBlocks(block.children, key)}
            </blockquote>
          );
        case "list": {
          const ListTag = block.ordered ? "ol" : "ul";
          return (
            <ListTag
              key={key}
              className={join(
                "fynns-chat-markdown-list",
                block.ordered
                  ? "fynns-chat-markdown-list--ol"
                  : "fynns-chat-markdown-list--ul",
              )}
              start={
                block.ordered && block.start !== 1 ? block.start : undefined
              }
            >
              {block.items.map((item, j) => renderItem(item, `${key}-li-${j}`))}
            </ListTag>
          );
        }
        case "hr":
          return <hr key={key} className="fynns-chat-markdown-hr" />;
        default:
          return null;
      }
    });

  const nodes = renderBlocks(blocks, "b").filter(Boolean) as ReactNode[];
  if (showCursor && nodes.length > 0) {
    const wrapped = applyStreamingTail(nodes);
    if (wrapped != null) {
      return (
        <div className={join("fynns-chat-markdown", className)}>
          {wrapped}
        </div>
      );
    }
  }

  return <div className={join("fynns-chat-markdown", className)}>{nodes}</div>;
}

ChatMarkdown.displayName = "ChatMarkdown";

(ChatMarkdown as FynnsNamed).fynnsName = "ChatMarkdown";
