import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import overviewDoc from "../../docs/01-project-overview.md?raw";
import userGuideDoc from "../../docs/02-user-guide.md?raw";
import techArchDoc from "../../docs/03-tech-architecture.md?raw";
import engineeringSkillsDoc from "../../docs/04-engineering-skills.md?raw";

export interface ProjectDocEntry {
  readonly id: string;
  readonly index: number;
  readonly filename: string;
  readonly tabLabelVi: string;
  readonly tabLabelEn: string;
  readonly subtitle: string;
  readonly content: string;
}

export const PROJECT_DOCS: readonly ProjectDocEntry[] = [
  {
    id: "overview",
    index: 0,
    filename: "docs/01-project-overview.md",
    tabLabelVi: "01 Tổng Quan",
    tabLabelEn: "01 Overview",
    subtitle: "Domain Problem · Living World Actors · Mission ROI",
    content: overviewDoc,
  },
  {
    id: "user-guide",
    index: 1,
    filename: "docs/02-user-guide.md",
    tabLabelVi: "02 Hướng Dẫn",
    tabLabelEn: "02 User Guide",
    subtitle: "3D Stage · 4-Phase Director · CAM & Optical ISL Workflows",
    content: userGuideDoc,
  },
  {
    id: "tech-architecture",
    index: 2,
    filename: "docs/03-tech-architecture.md",
    tabLabelVi: "03 Công Nghệ",
    tabLabelEn: "03 Tech Stack",
    subtitle: "FastAPI + Three.js Parity · GLSL · 60 FPS Anti-Lag · OWASP CSP",
    content: techArchDoc,
  },
  {
    id: "engineering-skills",
    index: 3,
    filename: "docs/04-engineering-skills.md",
    tabLabelVi: "04 Kỹ Năng",
    tabLabelEn: "04 Skills",
    subtitle: "Solution Architect & Principal Engineering Competency Matrix",
    content: engineeringSkillsDoc,
  },
] as const;

interface DocHeading {
  readonly id: string;
  readonly level: number;
  readonly text: string;
}

type MarkdownBlock =
  | { readonly type: "heading"; readonly level: 1 | 2 | 3 | 4; readonly id: string; readonly text: string }
  | { readonly type: "paragraph"; readonly text: string }
  | { readonly type: "blockquote"; readonly lines: readonly string[] }
  | { readonly type: "code"; readonly lang: string; readonly code: string }
  | { readonly type: "hr" }
  | { readonly type: "ul"; readonly items: readonly { text: string; nested: boolean }[] }
  | { readonly type: "ol"; readonly items: readonly string[] }
  | { readonly type: "table"; readonly headers: readonly string[]; readonly rows: readonly (readonly string[])[] };

function slugifyHeading(raw: string, fallbackIndex: number): string {
  const clean = raw
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return clean ? `doc-sec-${clean}-${fallbackIndex}` : `doc-sec-${fallbackIndex}`;
}

function isSafeHref(url: string): boolean {
  const trimmed = url.trim().toLowerCase();
  return trimmed.startsWith("https://") || trimmed.startsWith("http://") || trimmed.startsWith("#");
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|") || !trimmed.includes("-")) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function parseMarkdown(source: string): { blocks: MarkdownBlock[]; headings: DocHeading[] } {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  const headings: DocHeading[] = [];
  let i = 0;
  let headingCounter = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: "code", lang, code: codeLines.join("\n") });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    // Headings (# .. ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      const text = headingMatch[2].trim();
      const id = slugifyHeading(text, headingCounter++);
      blocks.push({ type: "heading", level, id, text });
      if (level === 2) {
        headings.push({ id, level, text });
      }
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "blockquote", lines: qLines });
      continue;
    }

    // GFM Table
    if (trimmed.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(lines[i]);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|") && lines[i].trim() !== "") {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    // Unordered list (including 2-space nested bullets)
    if (/^\s*[-*]\s+/.test(line)) {
      const items: { text: string; nested: boolean }[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const rawLine = lines[i];
        const indentMatch = rawLine.match(/^(\s*)[-*]\s+(.+)$/);
        if (indentMatch) {
          items.push({
            nested: indentMatch[1].length >= 2,
            text: indentMatch[2].trim(),
          });
        }
        i += 1;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    // Ordered list (also collects indented sub-bullets inside paragraph text safely)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i];
        const curTrim = cur.trim();
        const olMatch = curTrim.match(/^\d+\.\s+(.+)$/);
        if (olMatch) {
          items.push(olMatch[1].trim());
          i += 1;
        } else if (/^\s{2,}[-*]\s+/.test(cur) && items.length > 0) {
          const subText = curTrim.replace(/^[-*]\s+/, "");
          items[items.length - 1] = `${items[items.length - 1]} — ${subText}`;
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    // Paragraph (join contiguous plain lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i];
      const curTrim = cur.trim();
      if (
        !curTrim ||
        curTrim.startsWith("```") ||
        curTrim.startsWith(">") ||
        /^(#{1,4})\s+/.test(curTrim) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(curTrim) ||
        /^\s*[-*]\s+/.test(cur) ||
        /^\d+\.\s+/.test(curTrim) ||
        (curTrim.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(curTrim);
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: "paragraph", text: paraLines.join(" ") });
    } else {
      i += 1;
    }
  }

  return { blocks, headings };
}

/**
 * Pure React JSX inline Markdown parser (inline code, bold, italic, safe links)
 * with strict zero raw-HTML injection guarantees.
 */
function renderInlineMarkdown(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRe = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|\*[^*\s][^*]*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = tokenRe.exec(text);
  let partIdx = 0;

  while (match !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${partIdx++}`;

    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code key={key} className="docs-inline-code">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key} className="docs-strong">
          {renderInlineMarkdown(token.slice(2, -2), `${key}-b`)}
        </strong>,
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={key} className="docs-em">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith("[")) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch && isSafeHref(linkMatch[2])) {
        const href = linkMatch[2].trim();
        const isExternal = href.startsWith("http://") || href.startsWith("https://");
        nodes.push(
          <a
            key={key}
            href={href}
            className="docs-link"
            target={isExternal ? "_blank" : undefined}
            rel={isExternal ? "noopener noreferrer" : undefined}
          >
            {linkMatch[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
    match = tokenRe.exec(text);
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export interface ProjectDocsDrawerProps {
  readonly locale?: "EN" | "VI";
}

export const ProjectDocsDrawer: React.FC<ProjectDocsDrawerProps> = ({ locale = "EN" }) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const wasOpenRef = useRef<boolean>(false);

  const activeDoc = PROJECT_DOCS[activeIndex] ?? PROJECT_DOCS[0];

  const parsed = useMemo(() => parseMarkdown(activeDoc.content), [activeDoc.content]);

  // Pause background WebGL when open so GPU load drops to 0% while reading
  useEffect(() => {
    if (isOpen !== wasOpenRef.current) {
      wasOpenRef.current = isOpen;
      window.dispatchEvent(
        new CustomEvent("tvt:pause-bg-webgl", { detail: { paused: isOpen } }),
      );
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (wasOpenRef.current) {
        window.dispatchEvent(
          new CustomEvent("tvt:pause-bg-webgl", { detail: { paused: false } }),
        );
      }
    };
  }, []);

  // Close on Escape and guard global app shortcuts while drawer is open
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [isOpen]);

  // Reset reading scroll position when switching tabs
  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
    setCopied(false);
  }, [activeIndex, isOpen]);

  const handleCopyMarkdown = () => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(activeDoc.content).catch(() => undefined);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleJumpToSection = (headingId: string) => {
    const container = bodyRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`#${CSS.escape(headingId)}`);
    if (target) {
      target.scrollIntoView({ block: "start" });
    }
  };

  const launcherLabel = locale === "VI" ? "TÀI LIỆU" : "DOCS & TECH";

  const drawerModal = isOpen ? (
    <div
      className="docs-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) setIsOpen(false);
      }}
    >
      <section
        data-testid="project-docs-drawer"
        className="docs-modal"
        role="dialog"
        aria-modal="true"
        aria-label="HELIOS-ORBITAL-LEO Project Documentation Reader"
      >
        <header className="docs-modal-header">
          <div className="docs-modal-title-wrap">
            <span className="docs-kicker mono">HELIOS-ORBITAL-LEO // ENGINEERING DOSSIER</span>
            <div className="docs-meta-row">
              <span className="docs-file-badge mono">{activeDoc.filename}</span>
              <span className="docs-sub-meta mono">{activeDoc.subtitle}</span>
            </div>
          </div>

          <div className="docs-header-actions">
            <button
              type="button"
              className={`docs-action-btn ${copied ? "active-mint" : ""}`}
              onClick={handleCopyMarkdown}
            >
              {copied ? (locale === "VI" ? "ĐÃ SAO CHÉP" : "COPIED MD") : (locale === "VI" ? "SAO CHÉP MD" : "COPY MD")}
            </button>
            <button
              type="button"
              className="docs-action-btn docs-close-btn"
              onClick={() => setIsOpen(false)}
              aria-label="Close Documentation Reader"
            >
              ESC / CLOSE
            </button>
          </div>
        </header>

        <nav className="docs-tab-bar" role="tablist" aria-label="Documentation Sections">
          {PROJECT_DOCS.map((doc) => {
            const isActive = doc.index === activeIndex;
            return (
              <button
                key={doc.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`project-docs-tab-${doc.index}`}
                className={`docs-tab-btn ${isActive ? "active" : ""}`}
                onClick={() => setActiveIndex(doc.index)}
              >
                {doc.tabLabelVi}
              </button>
            );
          })}
        </nav>

        {parsed.headings.length > 0 && (
          <div className="docs-toc-strip" aria-label="Quick Section Jump">
            <span className="docs-toc-label mono">JUMP:</span>
            {parsed.headings.map((h) => (
              <button
                key={h.id}
                type="button"
                className="docs-toc-chip"
                onClick={() => handleJumpToSection(h.id)}
              >
                {h.text}
              </button>
            ))}
          </div>
        )}

        <div ref={bodyRef} className="docs-modal-body" tabIndex={0}>
          <article className="docs-markdown-article">
            {parsed.blocks.map((block, bIdx) => {
              const key = `blk-${activeDoc.id}-${bIdx}`;
              switch (block.type) {
                case "heading": {
                  if (block.level === 1) {
                    return (
                      <h1 key={key} id={block.id} className="docs-h1">
                        {renderInlineMarkdown(block.text, key)}
                      </h1>
                    );
                  }
                  if (block.level === 2) {
                    return (
                      <h2 key={key} id={block.id} className="docs-h2">
                        {renderInlineMarkdown(block.text, key)}
                      </h2>
                    );
                  }
                  if (block.level === 3) {
                    return (
                      <h3 key={key} id={block.id} className="docs-h3">
                        {renderInlineMarkdown(block.text, key)}
                      </h3>
                    );
                  }
                  return (
                    <h4 key={key} id={block.id} className="docs-h4">
                      {renderInlineMarkdown(block.text, key)}
                    </h4>
                  );
                }
                case "hr":
                  return <hr key={key} className="docs-hr" />;
                case "blockquote":
                  return (
                    <blockquote key={key} className="docs-blockquote">
                      {block.lines.map((line, lIdx) => (
                        <p key={`${key}-q-${lIdx}`} className="docs-p">
                          {renderInlineMarkdown(line, `${key}-q-${lIdx}`)}
                        </p>
                      ))}
                    </blockquote>
                  );
                case "code":
                  return (
                    <div key={key} className="docs-code-block">
                      {block.lang && <div className="docs-code-lang mono">{block.lang}</div>}
                      <pre className="docs-pre mono">
                        <code>{block.code}</code>
                      </pre>
                    </div>
                  );
                case "table":
                  return (
                    <div key={key} className="docs-table-wrap">
                      <table className="docs-table">
                        <thead>
                          <tr>
                            {block.headers.map((head, hIdx) => (
                              <th key={`${key}-th-${hIdx}`}>
                                {renderInlineMarkdown(head, `${key}-th-${hIdx}`)}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {block.rows.map((row, rIdx) => (
                            <tr key={`${key}-tr-${rIdx}`}>
                              {row.map((cell, cIdx) => (
                                <td key={`${key}-td-${rIdx}-${cIdx}`}>
                                  {renderInlineMarkdown(cell, `${key}-td-${rIdx}-${cIdx}`)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                case "ul":
                  return (
                    <ul key={key} className="docs-ul">
                      {block.items.map((item, iIdx) => (
                        <li
                          key={`${key}-li-${iIdx}`}
                          className={item.nested ? "docs-li docs-li-nested" : "docs-li"}
                        >
                          {renderInlineMarkdown(item.text, `${key}-li-${iIdx}`)}
                        </li>
                      ))}
                    </ul>
                  );
                case "ol":
                  return (
                    <ol key={key} className="docs-ol">
                      {block.items.map((item, iIdx) => (
                        <li key={`${key}-oli-${iIdx}`} className="docs-li">
                          {renderInlineMarkdown(item, `${key}-oli-${iIdx}`)}
                        </li>
                      ))}
                    </ol>
                  );
                case "paragraph":
                  return (
                    <p key={key} className="docs-p">
                      {renderInlineMarkdown(block.text, key)}
                    </p>
                  );
              }
            })}
          </article>
        </div>

        <footer className="docs-modal-footer mono">
          <span>PURE REACT JSX RENDERER · ZERO HTML INJECTION · WEBGL PAUSED WHILE OPEN</span>
          <span>
            {activeIndex + 1} / {PROJECT_DOCS.length} · {activeDoc.tabLabelEn.toUpperCase()}
          </span>
        </footer>
      </section>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        data-testid="project-docs-launcher"
        className={`hud-btn docs-launcher-btn ${isOpen ? "active" : ""}`}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        title={locale === "VI" ? "Mở tài liệu kỹ thuật dự án (4 tệp Markdown)" : "Open Project Engineering Documentation (4 Markdown Files)"}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        {launcherLabel}
      </button>
      {drawerModal && typeof document !== "undefined" ? createPortal(drawerModal, document.body) : null}
    </>
  );
};

export default ProjectDocsDrawer;
