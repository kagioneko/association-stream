/**
 * ThinkingView — LLM間の思考過程を横並びで比較するビュー
 * 各ステップで「なぜその連想をしたか」のreasonをLLMごとに並べる
 */
import styles from './ThinkingView.module.css'

const LLM_CONFIG = {
  claude: { label: 'Claude', color: '#f0a500' },
  gemini: { label: 'Gemini', color: '#4285f4' },
  codex:  { label: 'Codex',  color: '#10b981' },
}

const EMOTION_COLORS = {
  praise:      '#f0c040',
  bonding:     '#ce93d8',
  relaxation:  '#4caf50',
  stress:      '#ef5350',
  criticism:   '#ff7043',
  neutral:     '#8b949e',
}

export default function ThinkingView({ results = {}, llms = [], seed = '' }) {
  const activeLlms = llms.filter(l => (results[l]?.steps?.length ?? 0) > 0)
  if (activeLlms.length === 0) return null

  // 最大ステップ数
  const maxSteps = Math.max(...activeLlms.map(l => results[l]?.steps?.length ?? 0))

  return (
    <div className={styles.root}>
      {/* ヘッダー行: LLM名 */}
      <div className={styles.table}>
        <div className={styles.headerRow}>
          <div className={styles.stepCell} />
          {activeLlms.map(llm => {
            const cfg = LLM_CONFIG[llm] ?? { label: llm, color: '#8b949e' }
            return (
              <div key={llm} className={styles.llmHeader} style={{ '--c': cfg.color }}>
                {cfg.label}
              </div>
            )
          })}
        </div>

        {/* 種の行 */}
        <div className={styles.seedRow}>
          <div className={styles.stepCell}>種</div>
          {activeLlms.map(llm => (
            <div key={llm} className={styles.seedCell}>
              「{seed}」
            </div>
          ))}
        </div>

        {/* 各ステップ */}
        {Array.from({ length: maxSteps }, (_, i) => {
          const stepNum = i + 1
          const stepsByLlm = activeLlms.map(llm => results[llm]?.steps?.[i] ?? null)
          const hasAny = stepsByLlm.some(s => s !== null)
          if (!hasAny) return null

          return (
            <div key={i} className={`${styles.stepRow} ${i % 2 === 0 ? styles.even : ''}`}>
              <div className={styles.stepCell}>#{stepNum}</div>
              {activeLlms.map((llm, li) => {
                const step = stepsByLlm[li]
                if (!step) return <div key={llm} className={styles.emptyCell}>—</div>

                const ec = EMOTION_COLORS[step.emotion] ?? '#8b949e'
                return (
                  <div key={llm} className={styles.thinkCell}>
                    {/* 連想ワード */}
                    <div className={styles.wordRow}>
                      <span className={styles.fromWord}>{step.from}</span>
                      <span className={styles.arrow}>→</span>
                      <span className={styles.toWord}>{step.to}</span>
                    </div>
                    {/* 理由 */}
                    <div className={styles.reason}>
                      「{step.reason}」
                    </div>
                    {/* 感情タグ */}
                    <div className={styles.emotionTag} style={{ color: ec, borderColor: ec }}>
                      {step.emotion}
                    </div>
                  </div>
                )
              })}
            </div>
          )
        })}

        {/* 最終チェーン行 */}
        {activeLlms.some(l => results[l]?.done) && (
          <div className={styles.finalRow}>
            <div className={styles.stepCell}>完了</div>
            {activeLlms.map(llm => {
              const r = results[llm]
              if (!r?.done) return <div key={llm} className={styles.emptyCell}>実行中…</div>
              return (
                <div key={llm} className={styles.finalCell}>
                  {r.chain?.join(' → ')}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
