import { useState } from "react";
import "./App.css";

const initialMarkdown = `# 钉钉文档转 Markdown

把钉钉文档内容粘贴到左侧，这里会自动整理格式。

## 支持的格式

- 标题与段落
- **加粗**、*斜体* 和链接
- 有序列表、无序列表与引用
`;

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function inlineMarkdown(value: string) {
  return escapeHtml(value)
    .replace(
      /!\[([^\]]*)\]\((https?:\/\/[^\s)]+|data:image\/[^;\s]+;base64,[^\s)]+)\)/g,
      '<img src="$2" alt="$1" loading="lazy" />',
    )
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/~~([^~]+)~~/g, "<del>$1</del>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/__([^_]+)__/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/_([^_]+)_/g, "<em>$1</em>")
    .replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noreferrer">$1</a>',
    );
}

function markdownToHtml(markdown: string) {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const output: string[] = [];
  let listType: "ul" | "ol" | null = null;
  let inCodeBlock = false;
  let codeLanguage = "";
  let codeLines: string[] = [];
  const closeList = () => {
    if (listType) output.push(`</${listType}>`);
    listType = null;
  };

  const isTableRow = (line: string) => /^\|.*\|$/.test(line.trim());
  const isTableSeparator = (line: string) =>
    /^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?$/.test(line.trim());
  const tableCells = (line: string) =>
    line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split(/(?<!\\)\|/)
      .map((cell) => cell.replace(/\\\|/g, "|").trim());

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const trimmed = line.trim();
    const fence = /^\s*(`{3,}|~{3,})\s*([^ ]*)\s*$/.exec(line);
    if (fence) {
      closeList();
      if (inCodeBlock) {
        output.push(
          `<pre><code${codeLanguage ? ` class="language-${escapeHtml(codeLanguage)}"` : ""}>${escapeHtml(codeLines.join("\n"))}</code></pre>`,
        );
        codeLines = [];
        codeLanguage = "";
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
        codeLanguage = fence[2];
      }
      continue;
    }
    if (inCodeBlock) {
      codeLines.push(line);
      continue;
    }
    const unordered = /^[-*+]\s+(.+)$/.exec(trimmed);
    const ordered = /^\d+[.)]\s+(.+)$/.exec(trimmed);
    if (!trimmed) {
      closeList();
      continue;
    }
    if (unordered || ordered) {
      const nextType = unordered ? "ul" : "ol";
      if (listType !== nextType) {
        closeList();
        output.push(`<${nextType}>`);
        listType = nextType;
      }
      output.push(
        `<li>${inlineMarkdown((unordered ?? ordered)?.[1] ?? "")}</li>`,
      );
      continue;
    }
    if (isTableRow(line) && isTableSeparator(lines[index + 1] ?? "")) {
      closeList();
      const header = tableCells(line);
      const rows: string[][] = [];
      index += 2;
      while (index < lines.length && isTableRow(lines[index])) {
        rows.push(tableCells(lines[index]));
        index += 1;
      }
      const columnCount = Math.max(
        header.length,
        ...rows.map((row) => row.length),
      );
      const renderCells = (row: string[]) =>
        Array.from({ length: columnCount }, (_, cellIndex) =>
          inlineMarkdown(row[cellIndex] ?? ""),
        ).join("</td><td>");
      output.push(
        `<table><thead><tr><th>${renderCells(header).replaceAll("</td><td>", "</th><th>")}</th></tr></thead>${rows.length ? `<tbody>${rows.map((row) => `<tr><td>${renderCells(row)}</td></tr>`).join("")}</tbody>` : ""}</table>`,
      );
      index -= 1;
      continue;
    }
    closeList();
    const heading = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (heading)
      output.push(
        `<h${heading[1].length}>${inlineMarkdown(heading[2])}</h${heading[1].length}>`,
      );
    else if (trimmed.startsWith(">"))
      output.push(
        `<blockquote>${inlineMarkdown(trimmed.replace(/^>\s?/, ""))}</blockquote>`,
      );
    else if (/^#{1,6}\s+/.test(trimmed)) {
      const level = trimmed.match(/^#+/)?.[0].length ?? 1;
      output.push(
        `<h${level}>${inlineMarkdown(trimmed.replace(/^#+\s+/, ""))}</h${level}>`,
      );
    } else if (/^---+$/.test(trimmed)) output.push("<hr />");
    else output.push(`<p>${inlineMarkdown(trimmed)}</p>`);
  }
  if (inCodeBlock) {
    output.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
  }
  closeList();
  return output.join("") || '<p class="empty-preview">预览会显示在这里</p>';
}

function nodeToMarkdown(node: Node, depth = 0): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
  if (!(node instanceof HTMLElement)) return "";
  const tag = node.tagName.toLowerCase();
  if (["script", "style", "meta", "link", "svg"].includes(tag)) return "";
  const className = node.className.toString().toLowerCase();
  const isCodeBlock =
    tag === "pre" ||
    node.dataset.type === "code" ||
    /(?:code-block|codeblock|code-container)/.test(className);
  if (isCodeBlock) {
    const language =
      node.dataset.language ?? node.getAttribute("data-lang") ?? "";
    const code =
      node.textContent?.replace(/\r\n?/g, "\n").replace(/^\n|\n$/g, "") ?? "";
    const fence = "```";
    return `\n\n${fence}${language}\n${code}\n${fence}\n\n`;
  }
  if (node.tagName.toLowerCase() === "img") {
    const source = node.getAttribute("src");
    if (!source || !/^(https?:\/\/|data:image\/)/i.test(source)) return "";
    const alt = node.getAttribute("alt") ?? "图片";
    return `![${alt}](${source})\n\n`;
  }
  if (tag === "table") return tableToMarkdown(node, depth);
  if (tag === "input" && node.getAttribute("type") === "checkbox")
    return node.hasAttribute("checked") ? "[x] " : "[ ] ";
  const content = Array.from(node.childNodes)
    .map((child) => nodeToMarkdown(child, depth))
    .join("");
  if (/^h[1-6]$/.test(tag))
    return `${"#".repeat(Number(tag[1]))} ${content.trim()}\n\n`;
  if (tag === "strong" || tag === "b") return `**${content.trim()}**`;
  if (tag === "em" || tag === "i") return `*${content.trim()}*`;
  if (tag === "code") return `\`${content.trim()}\``;
  if (tag === "a")
    return `[${content.trim()}](${node.getAttribute("href") ?? ""})`;
  if (tag === "br") return "\n";
  if (tag === "del" || tag === "s" || tag === "strike")
    return `~~${content.trim()}~~`;
  if (tag === "li") {
    const checkbox = node.querySelector('input[type="checkbox"]');
    const marker = checkbox
      ? checkbox.hasAttribute("checked")
        ? "- [x] "
        : "- [ ] "
      : "- ";
    return `${"  ".repeat(depth)}${marker}${content.replace(/\[x\]|\[ \]/, "").trim()}\n`;
  }
  if (tag === "ul" || tag === "ol") {
    const items = Array.from(node.children)
      .map((child, index) => {
        const item = nodeToMarkdown(child, depth);
        return tag === "ol"
          ? item.replace(/^(\s*)- /, `$1${index + 1}. `)
          : item;
      })
      .join("");
    return `${items}\n`;
  }
  if (tag === "blockquote") return `> ${content.trim()}\n\n`;
  if (["p", "div", "section", "article"].includes(tag))
    return `${content.trim()}\n\n`;
  return content;
}

function tableToMarkdown(table: HTMLElement, depth: number) {
  const rows = Array.from(table.querySelectorAll("tr"));
  if (!rows.length) return "";
  const values = rows.map((row) =>
    Array.from(row.children)
      .filter((cell): cell is HTMLElement => /^(TD|TH)$/.test(cell.tagName))
      .map((cell) =>
        nodeToMarkdown(cell, depth)
          .replace(/\n{2,}/g, " ")
          .replace(/\n/g, " ")
          .replace(/\|/g, "\\|")
          .trim(),
      ),
  );
  const columnCount = Math.max(...values.map((row) => row.length));
  const normalize = (row: string[]) =>
    `| ${Array.from({ length: columnCount }, (_, index) => row[index] ?? "").join(" | ")} |`;
  return `\n\n${normalize(values[0])}\n${normalize(Array(columnCount).fill("---"))}\n${values
    .slice(1)
    .map(normalize)
    .join("\n")}\n\n`;
}

function htmlToMarkdown(html: string) {
  const document = new DOMParser().parseFromString(html, "text/html");
  return nodeToMarkdown(document.body)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function App() {
  const [markdown, setMarkdown] = useState(initialMarkdown);
  const [copied, setCopied] = useState(false);
  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const html = event.clipboardData.getData("text/html");
    if (!html) return;
    event.preventDefault();
    const textarea = event.currentTarget;
    const pastedMarkdown = htmlToMarkdown(html);
    setMarkdown(
      `${markdown.slice(0, textarea.selectionStart)}${pastedMarkdown}${markdown.slice(textarea.selectionEnd)}`,
    );
  };
  const copyMarkdown = async () => {
    await navigator.clipboard.writeText(markdown);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="brand-mark">D</div>
        <div>
          <p className="eyebrow">DOCUMENT WORKBENCH</p>
          <h1>
            DingDoc <span>/</span> Markdown
          </h1>
        </div>
        <div className="header-note">Paste cleaner. Write clearer.</div>
      </header>
      <section className="workspace" aria-label="Markdown 编辑器">
        <article className="editor-panel panel">
          <div className="panel-heading">
            <div>
              <span className="status-dot" />
              输入内容
            </div>
            <span className="format-label">MARKDOWN</span>
          </div>
          <textarea
            aria-label="Markdown 输入区"
            value={markdown}
            onChange={(event) => setMarkdown(event.target.value)}
            onPaste={handlePaste}
            spellCheck="false"
          />
          <div className="panel-footer">
            <span>支持直接粘贴钉钉文档内容</span>
            <span>{markdown.length} 字符</span>
          </div>
        </article>
        <article className="preview-panel panel">
          <div className="panel-heading">
            <div>
              <span className="preview-icon">◒</span>实时预览
            </div>
            <button
              type="button"
              className="copy-button"
              onClick={copyMarkdown}
            >
              {copied ? "已复制" : "复制 Markdown"}
            </button>
          </div>
          <div
            className="markdown-preview"
            dangerouslySetInnerHTML={{ __html: markdownToHtml(markdown) }}
          />
        </article>
      </section>
      <footer className="app-footer">
        <span>钉钉文档格式整理器</span>
        <span>本地处理 · 内容不会上传</span>
      </footer>
    </main>
  );
}

export default App;
