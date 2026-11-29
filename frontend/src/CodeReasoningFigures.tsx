/* Figures of the post "Use Code for Visual Reasoning at Pixel Space". Each one is placed in the Markdown by a line
   {{figure:name}}; BlogPage looks the name up in `codeReasoningFigures` (English) or `codeReasoningFiguresZh`. */

import type { BlogLang } from './data'

const ASSET = '/blog/code-reasoning/'

/** `code` and `video` are models used as they are; `tuned` is the open model we trained to write the programs. */
type Kind = 'code' | 'tuned' | 'video'

/** One system on VBVR-Pro. `id` and `ood` hold the split average, then Abstraction, Knowledge,
    Perception, Spatiality, Transformation. */
type Row = { model: string; kind: Kind; overall: number; id: number[]; ood: number[] }

const ROWS: Row[] = [
  {
    model: 'Wan2.2-I2V-A14B',
    kind: 'video',
    overall: 0.182,
    id: [0.157, 0.106, 0.147, 0.147, 0.178, 0.221],
    ood: [0.207, 0.304, 0.172, 0.157, 0.195, 0.301],
  },
  {
    model: 'LTX-2.3-I2AV',
    kind: 'video',
    overall: 0.112,
    id: [0.106, 0.08, 0.122, 0.093, 0.146, 0.077],
    ood: [0.119, 0.219, 0.168, 0.096, 0.091, 0.056],
  },
  {
    model: 'Veo 3.1',
    kind: 'video',
    overall: 0.309,
    id: [0.312, 0.358, 0.335, 0.335, 0.294, 0.222],
    ood: [0.305, 0.414, 0.29, 0.283, 0.312, 0.242],
  },
  {
    model: 'Kling VIDEO 3.0',
    kind: 'video',
    overall: 0.392,
    id: [0.356, 0.277, 0.365, 0.426, 0.39, 0.323],
    ood: [0.427, 0.399, 0.7, 0.421, 0.242, 0.455],
  },
  {
    model: 'Seedance 2.0',
    kind: 'video',
    overall: 0.499,
    id: [0.451, 0.439, 0.405, 0.471, 0.515, 0.435],
    ood: [0.547, 0.501, 0.634, 0.538, 0.538, 0.588],
  },
  {
    model: 'GPT-5.6 Luna',
    kind: 'code',
    overall: 0.568,
    id: [0.498, 0.4, 0.511, 0.648, 0.401, 0.67],
    ood: [0.639, 0.482, 0.651, 0.759, 0.649, 0.511],
  },
  {
    model: 'Gemini 3.8 Flash',
    kind: 'code',
    overall: 0.802,
    id: [0.779, 0.776, 0.765, 0.914, 0.738, 0.73],
    ood: [0.825, 0.782, 0.937, 0.837, 0.845, 0.758],
  },
  {
    model: 'Qwen3.8-27B (SFT)',
    kind: 'tuned',
    overall: 0.45,
    id: [0.406, 0.461, 0.325, 0.551, 0.31, 0.467],
    ood: [0.494, 0.377, 0.64, 0.592, 0.453, 0.3],
  },
  {
    model: 'Qwen3.8-27B (SFT + RL)',
    kind: 'tuned',
    overall: 0.631,
    id: [0.625, 0.608, 0.639, 0.838, 0.446, 0.681],
    ood: [0.636, 0.5, 0.813, 0.672, 0.626, 0.648],
  },
]

/* Every clip is 612 x 300: the program's video on the left, the ground truth on the right. The gallery and the
   misses are zero-shot results of Gemini 3.8 Flash from the VBVR-Pro run in the chart (outputs/pro__gemini-3.8-flash);
   the two Qwen clips are out-of-domain problems answered by the trained model (run 7, checkpoint 300). */
const GALLERY = ['gem_raven', 'gem_sliding', 'gem_sort', 'gem_venn', 'gem_pie', 'gem_pigment'] as const
const MISSES = ['gem_miss_rotation', 'gem_miss_mark'] as const
const QWEN = ['qwen_sorter', 'qwen_buoyancy'] as const
type ClipId = (typeof GALLERY)[number] | (typeof MISSES)[number] | (typeof QWEN)[number]
type ClipText = { title: string; text: string; alt: string }

type Text = {
  /** Prefix of the rows that answer through code, e.g. "Code · Gemini 3.8 Flash". */
  code: string
  legend: Record<Kind, string>
  chartTitle: string
  colours: string
  overall: string
  inDomain: string
  outDomain: string
  chartCaption: string
  byCategory: string
  categories: string[]
  realFrame: string
  realFrameAlt: string
  stateFrame: string
  stateFrameAlt: string
  videoAlt: string
  videoCaption: string
  galleryCaption: string
  missesCaption: string
  qwenCaption: string
  /** What follows a clip's title: ". " in English, a full stop without a space in Chinese. */
  stop: string
  clips: Record<ClipId, ClipText>
}

const TEXT: Record<BlogLang, Text> = {
  en: {
    code: 'Code',
    legend: {
      code: 'Language model writing code, used as is',
      tuned: 'Open language model, trained to write code',
      video: 'Video generation model, used as is',
    },
    chartTitle: 'Overall score on VBVR-Pro (0 to 1, higher is better)',
    colours: 'Colours',
    overall: 'Overall',
    inDomain: 'In-domain',
    outDomain: 'Out-of-domain',
    chartCaption:
      'Scores of the video generation models are from the VBVR-Pro paper. A program that fails to run produces no video. Such problems score zero for Gemini 3.8 Flash (16 of 500) and for Qwen (120 after SFT, 47 after RL); for GPT-5.6 Luna the 97 missing videos are replaced by the unchanged first frame.',
    byCategory: 'Scores by category',
    categories: ['Abstraction', 'Knowledge', 'Perception', 'Spatiality', 'Transformation'],
    realFrame: 'The real first frame',
    realFrameAlt:
      'The first frame: a 10 by 10 grid, a yellow agent on a blue square in the top row, a red square near the lower right, six cells marked with a black X',
    stateFrame: 'Drawn from the state alone',
    stateFrameAlt: 'The same frame drawn back from the state',
    videoAlt:
      'Two videos side by side: in both, the yellow agent moves down its column, passes between the crosses and reaches the red square',
    videoCaption:
      'The program’s video (left) and the ground truth (right). The two routes differ near the end and are both 13 steps long. The scorer gives this one 0.998.',
    galleryCaption:
      'Gemini 3.8 Flash, zero-shot, on VBVR-Pro. In each clip the program’s video is on the left and the ground truth on the right.',
    missesCaption: 'Both clips are from the same Gemini 3.8 Flash run.',
    qwenCaption:
      'Two out-of-domain problems answered by the trained Qwen: its video on the left of each clip, the ground truth on the right. Neither task is in its training data, and neither program keeps any image of the frame.',
    stop: '. ',
    clips: {
      gem_raven: {
        title: 'Raven’s matrices',
        text: 'Find the rule in the eight cells and draw the ninth.',
        alt: 'A 3 by 3 matrix of crosses, pentagons and squares; the empty last cell gets a pentagon in both videos',
      },
      gem_sliding: {
        title: 'Sliding puzzle',
        text: 'Put the numbered tiles in order in exactly 11 moves.',
        alt: 'A 3 by 3 sliding puzzle whose tiles end in order 1 to 8 in both videos',
      },
      gem_sort: {
        title: 'Sort by size',
        text: 'Line the animal faces up from largest to smallest.',
        alt: 'Three animal faces move to the bottom line, ordered from largest to smallest in both videos',
      },
      gem_venn: {
        title: 'Venn diagram',
        text: 'Colour the region that lies in all three circles.',
        alt: 'Three overlapping circles with their common region filled red in both videos',
      },
      gem_pie: {
        title: 'Read a chart',
        text: 'Outline the largest slice of the pie.',
        alt: 'A pie chart whose largest slice, 41.9 percent, is outlined in red in both videos',
      },
      gem_pigment: {
        title: 'Mix two pigments',
        text: 'Fill the square with the colour the two pigments make together.',
        alt: 'A square between a brown and a pale blue circle turns dark brown in both videos',
      },
      gem_miss_rotation: {
        title: 'A real miss',
        text: 'Rotate the camera half-way around a block sculpture. The program’s sculpture has the wrong shape.',
        alt: 'A sculpture of blocks seen after a camera move; the program’s blocks form a different shape from the ground truth',
      },
      gem_miss_mark: {
        title: 'Right answer, zero points',
        text: 'Mark the longest side with a small red circle. The program marks the right spot with a dot, the ground truth with a ring (close-up).',
        alt: 'Close-up of a polygon whose top side is marked at its midpoint: a small red dot in the program’s video, a red ring in the ground truth',
      },
      qwen_sorter: {
        title: 'Shape sorter',
        text: 'Slide each card into its matching outline, one card at a time.',
        alt: 'Three coloured cards slide one by one into a square, a diamond and a circle outline, in the same order in both videos',
      },
      qwen_buoyancy: {
        title: 'Buoyancy',
        text: 'One liquid is denser than the falling object. Show where each object ends up.',
        alt: 'Four objects fall into four cups; three sink to the bottom and the one in the dark liquid floats, in both videos',
      },
    },
  },
  zh: {
    code: '代码',
    legend: {
      code: '语言模型写代码，直接使用',
      tuned: '开源语言模型，训练后写代码',
      video: '视频生成模型，直接使用',
    },
    chartTitle: 'VBVR-Pro 总分（0 到 1，越高越好）',
    colours: '颜色',
    overall: '总分',
    inDomain: '域内',
    outDomain: '域外',
    chartCaption:
      '视频生成模型的分数来自 VBVR-Pro 论文。程序运行失败就没有视频。这类题目对 Gemini 3.8 Flash（500 道里有 16 道）和 Qwen（SFT 后 120 道，RL 后 47 道）按 0 分计；对 GPT-5.6 Luna，缺失的 97 段视频用不变的首帧代替。',
    byCategory: '各类别得分',
    categories: ['抽象', '知识', '感知', '空间', '变换'],
    realFrame: '真实的首帧',
    realFrameAlt: '首帧：一个 10 × 10 的网格，第一行的蓝色方块上有一个黄色小球，右下方有一个红色方块，六个格子标有黑色的 X',
    stateFrame: '只凭 state 画出的首帧',
    stateFrameAlt: '根据 state 重新画出的同一帧',
    videoAlt: '左右并排的两段视频：黄色小球都沿所在的列向下走，从叉号之间穿过，到达红色方块',
    videoCaption: '左边是程序生成的视频，右边是标准答案。两条路线在末尾不同，但都是 13 步。评分器给这段视频打了 0.998 分。',
    galleryCaption: 'Gemini 3.8 Flash，零样本，VBVR-Pro。每个片段左边是程序生成的视频，右边是标准答案。',
    missesCaption: '两个片段都来自同一次 Gemini 3.8 Flash 运行。',
    qwenCaption:
      '训练后的 Qwen 在两道域外题上的回答：每个片段左边是它的视频，右边是标准答案。这两个任务都不在它的训练数据里，两个程序也都没有保留任何画面图片。',
    stop: '。',
    clips: {
      gem_raven: {
        title: '瑞文矩阵',
        text: '找出前八格的规律，画出第九格。',
        alt: '由十字、五边形和正方形组成的 3 × 3 矩阵；两段视频都在空着的最后一格里画出了五边形',
      },
      gem_sliding: {
        title: '滑块拼图',
        text: '恰好用 11 步把数字块按顺序排好。',
        alt: '一个 3 × 3 的滑块拼图，两段视频里数字块最后都按 1 到 8 排好',
      },
      gem_sort: {
        title: '按大小排序',
        text: '把动物头像从大到小排成一行。',
        alt: '三个动物头像移到底部的横线上，两段视频里都按从大到小排列',
      },
      gem_venn: {
        title: '韦恩图',
        text: '给三个圆共有的区域涂上颜色。',
        alt: '三个相交的圆，两段视频里它们共有的区域都被涂成红色',
      },
      gem_pie: {
        title: '读图表',
        text: '描出饼图里最大的那一块。',
        alt: '一张饼图，两段视频里最大的一块（41.9%）都被红线描出',
      },
      gem_pigment: {
        title: '混合两种颜料',
        text: '把方块填成两种颜料混合后的颜色。',
        alt: '棕色圆和淡蓝色圆之间的方块，在两段视频里都变成深棕色',
      },
      gem_miss_rotation: {
        title: '真的做错了',
        text: '把相机绕积木雕塑转半圈。程序画出的雕塑形状是错的。',
        alt: '相机转动之后的积木雕塑；程序画出的积木形状和标准答案不同',
      },
      gem_miss_mark: {
        title: '答对了，却是 0 分',
        text: '用小红圈标出最长的边。程序在正确的位置画了一个圆点，标准答案画的是圆环（局部放大）。',
        alt: '多边形的局部放大图，上边的中点处有标记：程序的视频里是一个小红点，标准答案里是一个红色圆环',
      },
      qwen_sorter: {
        title: '形状配对',
        text: '把每张卡片滑进对应的轮廓，一次只动一张。',
        alt: '三张彩色卡片依次滑进正方形、菱形和圆形的轮廓，两段视频里的顺序相同',
      },
      qwen_buoyancy: {
        title: '浮力',
        text: '有一杯液体的密度比下落的物体大。画出每个物体最后停在哪里。',
        alt: '四个物体落进四个杯子；两段视频里都是三个沉到杯底，深色液体里的那个浮在液面',
      },
    },
  },
}

const f3 = (v: number) => v.toFixed(3)
const label = (r: Row, T: Text) => (r.kind === 'video' ? r.model : `${T.code} · ${r.model}`)

/** Overall score, one bar per system, best first. The table below it carries the same numbers. */
function ResultsChart({ T }: { T: Text }) {
  const rows = [...ROWS].sort((a, b) => b.overall - a.overall)
  return (
    <figure className="post-fig">
      <div className="bars">
        <p className="bars-title">{T.chartTitle}</p>
        <ul className="bars-legend" aria-label={T.colours}>
          {(['code', 'tuned', 'video'] as Kind[]).map((k) => (
            <li key={k}>
              <i className={`bars-swatch ${k}`} aria-hidden="true" />
              {T.legend[k]}
            </li>
          ))}
        </ul>
        <ul className="bars-rows">
          {rows.map((r) => (
            <li key={r.model} className="bar-row" tabIndex={0}>
              <span className="bar-name">{label(r, T)}</span>
              <span className="bar-track">
                <span className={`bar-fill ${r.kind}`} style={{ width: `${r.overall * 100}%` }} />
                <span className="bar-val" style={{ left: `${r.overall * 100}%` }}>
                  {f3(r.overall)}
                </span>
                <span className="bar-tip" role="tooltip">
                  {T.overall} <b>{f3(r.overall)}</b> · {T.inDomain} {f3(r.id[0])} · {T.outDomain} {f3(r.ood[0])}
                  <small>{T.legend[r.kind]}</small>
                </span>
              </span>
            </li>
          ))}
        </ul>
        <div className="bars-axis" aria-hidden="true">
          <span className="bar-name" />
          <span className="bars-ticks">
            {[0, 0.25, 0.5, 0.75, 1].map((t) => (
              <span key={t} style={{ left: `${t * 100}%` }}>
                {t === 0 ? '0' : t === 1 ? '1.0' : String(t)}
              </span>
            ))}
          </span>
        </div>
      </div>
      <figcaption>{T.chartCaption}</figcaption>
    </figure>
  )
}

function ResultsTable({ T }: { T: Text }) {
  return (
    <figure className="post-fig">
      <div className="table-scroll">
        <table className="num-table">
          <thead>
            <tr>
              <th scope="col">VBVR-Pro</th>
              <th scope="col">{T.overall}</th>
              <th scope="col">{T.inDomain}</th>
              <th scope="col">{T.outDomain}</th>
            </tr>
          </thead>
          {(['video', 'code', 'tuned'] as Kind[]).map((k) => (
            <tbody key={k}>
              <tr className="is-group">
                <th scope="colgroup" colSpan={4}>
                  {T.legend[k]}
                </th>
              </tr>
              {ROWS.filter((r) => r.kind === k).map((r) => (
                <tr key={r.model} className={k === 'video' ? undefined : 'is-code'}>
                  <th scope="row">{label(r, T)}</th>
                  <td>{f3(r.overall)}</td>
                  <td>{f3(r.id[0])}</td>
                  <td>{f3(r.ood[0])}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <details className="post-details">
        <summary>{T.byCategory}</summary>
        {(['id', 'ood'] as const).map((split) => (
          <div className="table-scroll" key={split}>
            <table className="num-table">
              <thead>
                <tr>
                  <th scope="col">{split === 'id' ? T.inDomain : T.outDomain}</th>
                  {T.categories.map((c) => (
                    <th scope="col" key={c}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.map((r) => (
                  <tr key={r.model} className={r.kind === 'video' ? undefined : 'is-code'}>
                    <th scope="row">{label(r, T)}</th>
                    {r[split].slice(1).map((v, k) => (
                      <td key={k}>{f3(v)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </details>
    </figure>
  )
}

/** Checkpoint of the worked example: the real first frame beside the frame drawn from the state alone. */
function Check({ T }: { T: Text }) {
  return (
    <figure className="post-fig">
      <div className="pair">
        <div>
          <img src={`${ASSET}path_first.png`} width={512} height={512} alt={T.realFrameAlt} />
          <span>{T.realFrame}</span>
        </div>
        <div>
          <img src={`${ASSET}path_state.png`} width={512} height={512} loading="lazy" alt={T.stateFrameAlt} />
          <span>{T.stateFrame}</span>
        </div>
      </div>
    </figure>
  )
}

function Video({ T }: { T: Text }) {
  return (
    <figure className="post-fig">
      <img className="clip" src={`${ASSET}path.gif`} width={612} height={300} loading="lazy" alt={T.videoAlt} />
      <figcaption>{T.videoCaption}</figcaption>
    </figure>
  )
}

function Clips({ T, ids, caption }: { T: Text; ids: readonly ClipId[]; caption: string }) {
  return (
    <figure className="post-fig">
      <div className="clips">
        {ids.map((id) => (
          <div className="clip-card" key={id}>
            <img src={`${ASSET}${id}.gif`} width={612} height={300} loading="lazy" alt={T.clips[id].alt} />
            <p>
              <b>
                {T.clips[id].title}
                {T.stop.trim()}
              </b>
              {T.stop.endsWith(' ') ? ' ' : ''}
              {T.clips[id].text}
            </p>
          </div>
        ))}
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

function figures(lang: BlogLang): Record<string, () => JSX.Element> {
  const T = TEXT[lang]
  return {
    check: () => <Check T={T} />,
    video: () => <Video T={T} />,
    results: () => <ResultsChart T={T} />,
    table: () => <ResultsTable T={T} />,
    gallery: () => <Clips T={T} ids={GALLERY} caption={T.galleryCaption} />,
    misses: () => <Clips T={T} ids={MISSES} caption={T.missesCaption} />,
    qwen: () => <Clips T={T} ids={QWEN} caption={T.qwenCaption} />,
  }
}

export const codeReasoningFigures = figures('en')
export const codeReasoningFiguresZh = figures('zh')
