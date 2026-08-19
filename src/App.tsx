import { useState } from 'react'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import heroImg from './assets/hero.png'
import './App.css'

function App() {
  const [count, setCount] = useState(0)

  return (
    <>
import { useState } from 'react'
import './App.css'

const initialMarkdown = `# 钉钉文档转 Markdown

把钉钉文档内容粘贴到左侧，这里会自动整理格式。

## 支持的格式

- 标题与段落
- **加粗**、*斜体* 和链接
- 有序列表、无序列表与引用
`

function escapeHtml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;')
}

function inlineMarkdown(value: string) {
  return escapeHtml(value)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_]+)__/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/_([^_]+)_/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
}

function markdownToHtml(markdown: string) {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n')
  const output: string[] = []
  let listType: 'ul' | 'ol' | null = null
  const closeList = () => { if (listType) output.push(`</${listType}>`); listType = null }

  lines.forEach((line) => {
    const trimmed = line.trim()
    const unordered = /^[-*+]\s+(.+)$/.exec(trimmed)
    const ordered = /^\d+[.)]\s+(.+)$/.exec(trimmed)
    if (!trimmed) { closeList(); return }
    if (unordered || ordered) {
      const nextType = unordered ? 'ul' : 'ol'
      if (listType !== nextType) { closeList(); output.push(`<${nextType}>`); listType = nextType }
      output.push(`<li>${inlineMarkdown((unordered ?? ordered)?.[1] ?? '')}</li>`)
      return
    }
    closeList()
    const heading = /^(#{1,3})\s+(.+)$/.exec(trimmed)
    if (heading) output.push(`<h${heading[1].length}>${inlineMarkdown(heading[2])}</h${heading[1].length}>`)
    else if (trimmed.startsWith('>')) output.push(`<blockquote>${inlineMarkdown(trimmed.replace(/^>\s?/, ''))}</blockquote>`)
    else if (/^---+$/.test(trimmed)) output.push('<hr />')
    else output.push(`<p>${inlineMarkdown(trimmed)}</p>`)
  })
  closeList()
  return output.join('') || '<p class="empty-preview">预览会显示在这里</p>'
}

function nodeToMarkdown(node: Node, depth = 0): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? ''
  if (!(node instanceof HTMLElement)) return ''
  const content = Array.from(node.childNodes).map((child) => nodeToMarkdown(child, depth)).join('')
  const tag = node.tagName.toLowerCase()
  if (/^h[1-6]$/.test(tag)) return `${'#'.repeat(Number(tag[1]))} ${content.trim()}\n\n`
  if (tag === 'strong' || tag === 'b') return `**${content.trim()}**`
  if (tag === 'em' || tag === 'i') return `*${content.trim()}*`
  if (tag === 'code') return `\`${content.trim()}\``
  if (tag === 'a') return `[${content.trim()}](${node.getAttribute('href') ?? ''})`
  if (tag === 'br') return '\n'
  if (tag === 'li') return `${'  '.repeat(depth)}- ${content.trim()}\n`
  if (tag === 'ul' || tag === 'ol') {
    const items = Array.from(node.children).map((child, index) => {
      const item = nodeToMarkdown(child, depth)
      return tag === 'ol' ? item.replace(/^\s*- /, `${index + 1}. `) : item
    }).join('')
    return `${items}\n`
  }
  if (tag === 'blockquote') return `> ${content.trim()}\n\n`
  if (['p', 'div', 'section', 'article'].includes(tag)) return `${content.trim()}\n\n`
  return content
}

function htmlToMarkdown(html: string) {
  const document = new DOMParser().parseFromString(html, 'text/html')
  return nodeToMarkdown(document.body).replace(/\n{3,}/g, '\n\n').trim()
}

function App() {
  const [markdown, setMarkdown] = useState(initialMarkdown)
  const [copied, setCopied] = useState(false)
  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const html = event.clipboardData.getData('text/html')
    if (!html) return
    event.preventDefault()
    const textarea = event.currentTarget
    const pastedMarkdown = htmlToMarkdown(html)
    setMarkdown(`${markdown.slice(0, textarea.selectionStart)}${pastedMarkdown}${markdown.slice(textarea.selectionEnd)}`)
  }
  const copyMarkdown = async () => {
    await navigator.clipboard.writeText(markdown)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return <main className="app-shell">
    <header className="app-header">
      <div className="brand-mark">D</div>
      <div><p className="eyebrow">DOCUMENT WORKBENCH</p><h1>DingDoc <span>/</span> Markdown</h1></div>
      <div className="header-note">Paste cleaner. Write clearer.</div>
    </header>
    <section className="workspace" aria-label="Markdown 编辑器">
      <article className="editor-panel panel">
        <div className="panel-heading"><div><span className="status-dot" />输入内容</div><span className="format-label">MARKDOWN</span></div>
        <textarea aria-label="Markdown 输入区" value={markdown} onChange={(event) => setMarkdown(event.target.value)} onPaste={handlePaste} spellCheck="false" />
        <div className="panel-footer"><span>支持直接粘贴钉钉文档内容</span><span>{markdown.length} 字符</span></div>
      </article>
      <article className="preview-panel panel">
        <div className="panel-heading"><div><span className="preview-icon">◒</span>实时预览</div><button type="button" className="copy-button" onClick={copyMarkdown}>{copied ? '已复制' : '复制 Markdown'}</button></div>
        <div className="markdown-preview" dangerouslySetInnerHTML={{ __html: markdownToHtml(markdown) }} />
      </article>
    </section>
    <footer className="app-footer"><span>钉钉文档格式整理器</span><span>本地处理 · 内容不会上传</span></footer>
  </main>
}

export default App

      <div className="ticks"></div>

      <section id="next-steps">
        <div id="docs">
          <svg className="icon" role="presentation" aria-hidden="true">
            <use href="/icons.svg#documentation-icon"></use>
          </svg>
          <h2>Documentation</h2>
          <p>Your questions, answered</p>
          <ul>
            <li>
              <a href="https://vite.dev/" target="_blank">
                <img className="logo" src={viteLogo} alt="" />
                Explore Vite
              </a>
            </li>
            <li>
              <a href="https://react.dev/" target="_blank">
                <img className="button-icon" src={reactLogo} alt="" />
                Learn more
              </a>
            </li>
          </ul>
        </div>
        <div id="social">
          <svg className="icon" role="presentation" aria-hidden="true">
            <use href="/icons.svg#social-icon"></use>
          </svg>
          <h2>Connect with us</h2>
          <p>Join the Vite community</p>
          <ul>
            <li>
              <a href="https://github.com/vitejs/vite" target="_blank">
                <svg
                  className="button-icon"
                  role="presentation"
                  aria-hidden="true"
                >
                  <use href="/icons.svg#github-icon"></use>
                </svg>
                GitHub
              </a>
            </li>
            <li>
              <a href="https://chat.vite.dev/" target="_blank">
                <svg
                  className="button-icon"
                  role="presentation"
                  aria-hidden="true"
                >
                  <use href="/icons.svg#discord-icon"></use>
                </svg>
                Discord
              </a>
            </li>
            <li>
              <a href="https://x.com/vite_js" target="_blank">
                <svg
                  className="button-icon"
                  role="presentation"
                  aria-hidden="true"
                >
                  <use href="/icons.svg#x-icon"></use>
                </svg>
                X.com
              </a>
            </li>
            <li>
              <a href="https://bsky.app/profile/vite.dev" target="_blank">
                <svg
                  className="button-icon"
                  role="presentation"
                  aria-hidden="true"
                >
                  <use href="/icons.svg#bluesky-icon"></use>
                </svg>
                Bluesky
              </a>
            </li>
          </ul>
        </div>
      </section>

      <div className="ticks"></div>
      <section id="spacer"></section>
    </>
  )
}

export default App
