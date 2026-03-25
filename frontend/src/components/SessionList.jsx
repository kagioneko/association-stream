import { useState, useEffect } from 'react'
import styles from './SessionList.module.css'

const LLM_COLORS = {
  claude: '#f0a500',
  gemini: '#4285f4',
  codex:  '#10b981',
}

export default function SessionList() {
  const [sessions, setSessions] = useState([])
  const [loading, setLoading]   = useState(true)

  useEffect(() => {
    fetch('/api/sessions')
      .then(r => r.json())
      .then(data => { setSessions(data); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  if (loading) return <div className={styles.loading}>読み込み中…</div>
  if (sessions.length === 0) return (
    <div className={styles.empty}>
      <span>📭</span>
      <p>まだセッションがありません。連想を始めよう！</p>
    </div>
  )

  return (
    <div className={styles.root}>
      <h2 className={styles.title}>過去のセッション</h2>
      <div className={styles.list}>
        {sessions.map(s => (
          <a
            key={s.session_id}
            href={`/view/${s.session_id}`}
            className={styles.card}
            target="_blank"
            rel="noreferrer"
          >
            <div className={styles.cardHeader}>
              <span className={styles.seed}>「{s.seed}」</span>
              <span
                className={styles.llmTag}
                style={{ color: LLM_COLORS[s.llm] ?? '#8b949e' }}
              >
                {s.llm}
              </span>
            </div>
            <div className={styles.chain}>
              {s.chain?.join(' → ')}
            </div>
            <div className={styles.meta}>
              {new Date(s.created_at).toLocaleString('ja-JP')}
            </div>
          </a>
        ))}
      </div>
    </div>
  )
}
