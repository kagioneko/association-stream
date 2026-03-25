import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import ChainFlow from './ChainFlow'
import NeuroBar from './NeuroBar'
import styles from './ViewSession.module.css'

const LLM_COLORS = {
  claude: '#f0a500',
  gemini: '#4285f4',
  codex:  '#10b981',
}

export default function ViewSession() {
  const { sessionId } = useParams()
  const [data, setData]     = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]   = useState(null)

  useEffect(() => {
    fetch(`/api/session/${sessionId}`)
      .then(r => {
        if (!r.ok) throw new Error('Not found')
        return r.json()
      })
      .then(d => { setData(d); setLoading(false) })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [sessionId])

  if (loading) return <div className={styles.center}>読み込み中…</div>
  if (error)   return <div className={styles.center}>セッションが見つかりません</div>

  const llmColor = LLM_COLORS[data.llm] ?? '#8b949e'
  const dominantState = data.final_state?.state
    ? Object.entries(data.final_state.state).sort((a, b) => b[1] - a[1])[0]
    : null

  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.logo}>🧠</span>
          <h1 className={styles.title}>Association Stream</h1>
        </div>
        <a href="/" className={styles.homeLink}>← 新しい連想を始める</a>
      </header>

      <main className={styles.main}>
        {/* メタ情報 */}
        <div className={styles.meta}>
          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>種</span>
            <span className={styles.metaValue}>「{data.seed}」</span>
          </div>
          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>LLM</span>
            <span className={styles.metaValue} style={{ color: llmColor }}>{data.llm}</span>
          </div>
          {data.preset && (
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>プリセット</span>
              <span className={styles.metaValue}>{data.preset}</span>
            </div>
          )}
          {data.mood && (
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>初期感情</span>
              <span className={styles.metaValue}>{data.mood}</span>
            </div>
          )}
          {dominantState && (
            <div className={styles.metaItem}>
              <span className={styles.metaLabel}>最終感情</span>
              <span className={styles.metaValue}>{dominantState[0]} ({dominantState[1].toFixed(2)})</span>
            </div>
          )}
          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>日時</span>
            <span className={styles.metaValue}>{new Date(data.created_at).toLocaleString('ja-JP')}</span>
          </div>
        </div>

        {/* 連想チェーン */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>連想の流れ</h2>
          <div className={styles.chainScroll}>
            <ChainFlow steps={data.steps ?? []} seed={data.seed} />
          </div>
          <div className={styles.chainFull}>
            {data.chain?.join(' → ')}
          </div>
        </section>

        {/* ステップ詳細 */}
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>思考過程</h2>
          <div className={styles.stepList}>
            {(data.steps ?? []).map((step, i) => (
              <div key={i} className={styles.stepRow}>
                <div className={styles.stepNum}>#{step.step}</div>
                <div className={styles.stepWords}>
                  <span className={styles.fromWord}>{step.from}</span>
                  <span className={styles.arrow}>→</span>
                  <span className={styles.toWord}>{step.to}</span>
                </div>
                <div className={styles.stepReasonBlock}>
                  <div className={styles.stepReasonLabel}>理由</div>
                  <div className={styles.stepReason}>「{step.reason}」</div>
                </div>
                <div className={styles.stepEmotion} data-emotion={step.emotion}>
                  {step.emotion}
                </div>
                <div className={styles.stepNeuro}>
                  <NeuroBar state={step.neuro_state ?? {}} compact />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 最終NeuroState */}
        {data.final_state?.state && (
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>最終 NeuroState</h2>
            <div className={styles.finalNeuro}>
              <NeuroBar state={data.final_state.state} />
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
