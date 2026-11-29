import React from 'react'
import ReactDOM from 'react-dom/client'
import BlogPage from './BlogPage'
import { codeReasoningFiguresZh } from './CodeReasoningFigures'
import './site.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BlogPage lang="zh" slug="use-code-for-visual-reasoning" figures={codeReasoningFiguresZh} />
  </React.StrictMode>,
)
