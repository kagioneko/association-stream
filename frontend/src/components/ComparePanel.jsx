import { useState } from 'react'
import ChainFlow from './ChainFlow'
import NeuroBar from './NeuroBar'
import ThinkingView from './ThinkingView'
import styles from './ComparePanel.module.css'

const LLM_OPTIONS = [
  { value: 'claude',   label: 'Claude',   color: '#f0a500' },
  { value: 'gemini',   label: 'Gemini',   color: '#4285f4' },
  { value: 'codex',    label: 'Codex',    color: '#10b981' },
  { value: 'glm',      label: 'GLM-4.5',  color: '#c084fc' },
  { value: 'qwen',     label: 'Qwen3',    color: '#f97316' },
  { value: 'nemotron', label: 'Nemotron', color: '#22d3ee' },
  { value: 'gpt-oss',  label: 'GPT-OSS',  color: '#a3e635' },
]

const MOOD_OPTIONS = [
  { value: '',           label: 'なし' },
  { value: 'stress',     label: 'ストレス' },
  { value: 'relaxation', label: 'リラックス' },
  { value: 'praise',     label: '称賛' },
  { value: 'bonding',    label: '絆' },
  { value: 'criticism',  label: '批判' },
]

export default function ComparePanel() {
  const [seed, setSeed]     = useState('')
  const [steps, setSteps]   = useState(5)
  const [mood, setMood]     = useState('')
  const [selectedLlms, setSelectedLlms] = useState(['claude', 'gemini'])

  const [running, setRunning] = useState(false)
  const [viewMode, setViewMode] = useState('chain') // 'chain' | 'thinking'
  // { [llm]: { steps: [], neuroState: {}, done: bool, sessionId: str } }
  const [results, setResults] = useState({})

  const toggleLlm = (val) => {
    setSelectedLlms(prev =>
      prev.includes(val)
        ? prev.length > 1 ? prev.filter(v => v !== val) : prev
        : [...prev, val]
    )
  }

  const updateResult = (llm, updater) => {
    setResults(prev => ({
      ...prev,
      [llm]: updater(prev[llm] ?? { steps: [], neuroState: {}, done: false, sessionId: null }),
    }))
  }

  const start = async () => {
    if (!seed.trim() || running) return
    setRunning(true)
    const init = {}
    for (const llm of selectedLlms) {
      init[llm] = { steps: [], neuroState: {}, done: false, sessionId: null }
    }
    setResults(init)

    // 各LLMを並列でfetch
    const fetches = selectedLlms.map(async (llm) => {
      const res = await fetch('/api/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seed: seed.trim(), steps, llm, mood, mood_power: 2.0 }),
      })
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buf = ''
      while (true) {
        const { value, done: streamDone } = await reader.read()
        if (streamDone) break
        buf += decoder.decode(value, { stream: true })
        const parts = buf.split('\n\n')
        buf = parts.pop()
        for (const part of parts) {
          const line = part.replace(/^data: /, '').trim()
          if (!line) continue
          try {
            const ev = JSON.parse(line)
            if (ev.type === 'start') {
              updateResult(llm, r => ({ ...r, sessionId: ev.session_id }))
            } else if (ev.type === 'step') {
              updateResult(llm, r => ({
                ...r,
                steps: [...r.steps, ev],
                neuroState: ev.neuro_state ?? {},
              }))
            } else if (ev.type === 'done') {
              updateResult(llm, r => ({ ...r, done: true, chain: ev.chain }))
            }
          } catch {}
        }
      }
    })

    await Promise.all(fetches)
    setRunning(false)
  }

  const allDone = selectedLlms.every(llm => results[llm]?.done)

  return (
    <div className={styles.root}>
      {/* コントロール */}
      <div className={styles.controls}>
        <div className={styles.controlRow}>
          <input
            className={styles.input}
            value={seed}
            onChange={e => setSeed(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && start()}
            placeholder="種となる言葉（例: 孤独）"
            disabled={running}
          />
          <div className={styles.llmGroup}>
            {LLM_OPTIONS.map(opt => (
              <button
                key={opt.value}
                className={`${styles.llmBtn} ${selectedLlms.includes(opt.value) ? styles.llmActive : ''}`}
                style={selectedLlms.includes(opt.value) ? { '--c': opt.color } : {}}
                onClick={() => toggleLlm(opt.value)}
                disabled={running}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className={styles.stepField}>
            <span className={styles.stepLabel}>ステップ: {steps}</span>
            <input
              type="range" min={3} max={10} value={steps}
              onChange={e => setSteps(Number(e.target.value))}
              disabled={running}
              className={styles.range}
            />
          </div>
          <select
            className={styles.select}
            value={mood}
            onChange={e => setMood(e.target.value)}
            disabled={running}
          >
            {MOOD_OPTIONS.map(m => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
          <button
            className={`${styles.startBtn} ${running ? styles.stopBtn : ''}`}
            onClick={start}
            disabled={!seed.trim() || running}
          >
            {running ? '実行中…' : '▶ 比較開始'}
          </button>
        </div>
      </div>

      {/* ビュー切り替えタブ */}
      {Object.keys(results).length > 0 && (
        <div className={styles.viewTabs}>
          <button
            className={`${styles.viewTab} ${viewMode === 'chain' ? styles.viewTabActive : ''}`}
            onClick={() => setViewMode('chain')}
          >
            連想チェーン
          </button>
          <button
            className={`${styles.viewTab} ${viewMode === 'thinking' ? styles.viewTabActive : ''}`}
            onClick={() => setViewMode('thinking')}
          >
            思考過程
          </button>
        </div>
      )}

      {/* 思考過程ビュー */}
      {Object.keys(results).length > 0 && viewMode === 'thinking' && (
        <ThinkingView results={results} llms={selectedLlms} seed={seed} />
      )}

      {/* 比較グリッド */}
      {Object.keys(results).length > 0 && viewMode === 'chain' && (
        <div
          className={styles.grid}
          style={{ gridTemplateColumns: `repeat(${selectedLlms.length}, 1fr)` }}
        >
          {selectedLlms.map(llm => {
            const cfg = LLM_OPTIONS.find(o => o.value === llm)
            const r   = results[llm] ?? { steps: [], neuroState: {}, done: false }
            return (
              <div key={llm} className={styles.col}>
                <div className={styles.colHeader} style={{ '--c': cfg.color }}>
                  <span className={styles.llmName}>{cfg.label}</span>
                  {r.done && <span className={styles.badge}>完了</span>}
                  {!r.done && running && <span className={styles.badgeRunning}>実行中</span>}
                </div>

                <div className={styles.chainArea}>
                  <ChainFlow
                    steps={r.steps}
                    seed={seed}
                    loading={running && !r.done}
                  />
                </div>

                {Object.keys(r.neuroState).length > 0 && (
                  <div className={styles.neuroArea}>
                    <NeuroBar state={r.neuroState} compact />
                  </div>
                )}

                {r.done && r.chain && (
                  <div className={styles.chainText}>
                    {r.chain.join(' → ')}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* 差分サマリー（chainモード時のみ） */}
      {allDone && selectedLlms.length >= 2 && (
        <div className={styles.diffSection}>
          <h3 className={styles.diffTitle}>連想チェーン比較</h3>
          <div className={styles.diffGrid}>
            {selectedLlms.map(llm => {
              const cfg = LLM_OPTIONS.find(o => o.value === llm)
              const r   = results[llm]
              const emotions = r.steps.map(s => s.emotion)
              const emotionCount = emotions.reduce((acc, e) => {
                acc[e] = (acc[e] ?? 0) + 1; return acc
              }, {})
              return (
                <div key={llm} className={styles.diffCard}>
                  <div className={styles.diffLlm} style={{ color: cfg.color }}>{cfg.label}</div>
                  <div className={styles.diffChain}>{r.chain?.join(' → ')}</div>
                  <div className={styles.diffEmotions}>
                    {Object.entries(emotionCount).map(([e, n]) => (
                      <span key={e} className={styles.emotionTag}>{e}×{n}</span>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {Object.keys(results).length === 0 && !running && (
        <div className={styles.empty}>
          <span className={styles.emptyIcon}>⚖️</span>
          <p>複数のLLMを選んで、同じ種からの連想の違いを比較しよう</p>
        </div>
      )}
    </div>
  )
}
