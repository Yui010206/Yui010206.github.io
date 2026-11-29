import React from 'react'
import ReactDOM from 'react-dom/client'
import BlogPage from './BlogPage'
import { codeReasoningFigures } from './CodeReasoningFigures'
import './site.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BlogPage slug="use-code-for-visual-reasoning" figures={codeReasoningFigures} />
  </React.StrictMode>,
)
