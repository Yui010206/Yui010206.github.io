import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { blogPostsByLang, type BlogLang, type BlogPost } from './data'
import { SiteFooter, SiteHeader } from './SiteHeader'

const blogCopy = {
  en: {
    home: '← Home',
    published: 'Published',
    langLabel: 'Language',
    posts: 'Posts',
  },
  zh: {
    home: '← 首页',
    published: '发布',
    langLabel: '语言',
    posts: '文章',
  },
} as const

type BlogPageProps = {
  lang?: BlogLang
  /** Which post this page shows; the first post of the language when omitted. */
  slug?: string
  /** Components a post can place with a line `{{figure:name}}`. */
  figures?: Record<string, () => JSX.Element>
}

const FIGURE_LINE = /^\{\{figure:([a-z-]+)\}\}$/

/** The Markdown split at its figure lines: text, figure, text, ... */
function blocks(body: string) {
  const out: { text?: string; figure?: string }[] = []
  let text: string[] = []
  for (const line of body.split('\n')) {
    const m = FIGURE_LINE.exec(line.trim())
    if (!m) {
      text.push(line)
      continue
    }
    if (text.join('').trim()) out.push({ text: text.join('\n') })
    out.push({ figure: m[1] })
    text = []
  }
  if (text.join('').trim()) out.push({ text: text.join('\n') })
  return out
}

/** Every post, newest first, each in this language where it exists and in English otherwise. */
function postList(lang: BlogLang): BlogPost[] {
  return blogPostsByLang.en
    .map((p) => blogPostsByLang[lang].find((q) => q.slug === p.slug) ?? p)
    .sort((a, b) => b.date.localeCompare(a.date))
}

export default function BlogPage({ lang = 'en', slug, figures = {} }: BlogPageProps) {
  const posts = blogPostsByLang[lang]
  const post = posts.find((p) => p.slug === slug) ?? posts[0]
  const copy = blogCopy[lang]
  const translated = Object.keys(post.href).length > 1

  return (
    <div className="page" id="top">
      <SiteHeader variant="blog" />

      <main className="container">
        <div className="blog-layout">
          <aside className="blog-aside">
            <a className="blog-back" href="/">
              {copy.home}
            </a>
            <div>
              <p className="blog-aside-label">{copy.published}</p>
              <time>{post.date}</time>
            </div>
            {translated ? (
              <div>
                <p className="blog-aside-label">{copy.langLabel}</p>
                <div className="blog-lang">
                  <a href={post.href.en} aria-current={lang === 'en' ? 'page' : undefined}>
                    English
                  </a>
                  <a href={post.href.zh} aria-current={lang === 'zh' ? 'page' : undefined}>
                    {post.zhLabel ?? '中文'}
                  </a>
                </div>
              </div>
            ) : null}
            <div>
              <p className="blog-aside-label">{copy.posts}</p>
              <div className="blog-posts">
                {postList(lang).map((p) => (
                  <a
                    key={p.slug}
                    href={p.href[lang] ?? p.href.en}
                    aria-current={p.slug === post.slug ? 'page' : undefined}
                  >
                    {p.title}
                  </a>
                ))}
              </div>
            </div>
          </aside>

          <article className={`prose${lang === 'zh' ? ' prose--zh' : ''}`}>
            {blocks(post.body).map((b, i) => {
              const Figure = b.figure ? figures[b.figure] : undefined
              if (Figure) return <Figure key={i} />
              return b.text ? (
                <ReactMarkdown key={i} remarkPlugins={[remarkGfm]}>
                  {b.text}
                </ReactMarkdown>
              ) : null
            })}
          </article>
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}
