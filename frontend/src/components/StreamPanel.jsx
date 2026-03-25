import { useState, useRef } from 'react'
import ChainFlow from './ChainFlow'
import NeuroBar from './NeuroBar'
import styles from './StreamPanel.module.css'

const LLM_OPTIONS = [
  { value: 'claude',   label: 'Claude',   color: '#f0a500' },
  { value: 'gemini',   label: 'Gemini',   color: '#4285f4' },
  { value: 'codex',    label: 'Codex',    color: '#10b981' },
  { value: 'glm',      label: 'GLM-4.5',  color: '#c084fc' },
  { value: 'qwen',     label: 'Qwen3',    color: '#f97316' },
  { value: 'nemotron', label: 'Nemotron', color: '#22d3ee' },
  { value: 'gpt-oss',  label: 'GPT-OSS',  color: '#a3e635' },
]

const PRESET_OPTIONS = [
  { value: '',                  label: 'デフォルト' },
  { value: 'neutral',           label: 'ニュートラル' },
  { value: 'paranoid_reviewer', label: '偏執的レビュワー' },
  { value: 'empathic_assistant',label: '共感型アシスタント' },
  { value: 'stubborn_engineer', label: '頑固なエンジニア' },
  { value: 'chaotic_founder',   label: 'カオスな創業者' },
  // ── キャラクター ──
  { value: 'misanthrope_ai',    label: '🖤 人間嫌いAI' },
  { value: 'yandere_ai',        label: '🔪 ヤンデレAI' },
  { value: 'altruist_ai',       label: '🌸 博愛AI' },
  { value: 'psychopath_ai',     label: '🧊 サイコパスAI' },
  // ── 発達心理 ──
  { value: 'toddler',           label: '🧸 幼児（3〜5歳）' },
  { value: 'adolescent',        label: '🌀 思春期（12〜15歳）' },
  { value: 'traumatized_child', label: '💔 トラウマを持つ子' },
  { value: 'secure_child',      label: '🌱 安全基地を持つ子' },
]

const MOOD_OPTIONS = [
  { value: '',           label: 'なし' },
  { value: 'stress',     label: 'ストレス' },
  { value: 'relaxation', label: 'リラックス' },
  { value: 'praise',     label: '称賛' },
  { value: 'bonding',    label: '絆' },
  { value: 'criticism',  label: '批判' },
]

export default function StreamPanel() {
  const [seed, setSeed]           = useState('')
  const [steps, setSteps]         = useState(7)
  const [llm, setLlm]             = useState('claude')
  const [preset, setPreset]       = useState('')
  const [mood, setMood]           = useState('')
  const [moodPower, setMoodPower] = useState(2.0)

  const [running, setRunning]       = useState(false)
  const [stepList, setStepList]     = useState([])
  const [neuroState, setNeuroState] = useState({})
  const [sessionId, setSessionId]   = useState(null)
  const [done, setDone]             = useState(false)
  const [chain, setChain]           = useState([])

  const esRef = useRef(null)

  const start = async () => {
    if (!seed.trim() || running) return
    setRunning(true)
    setStepList([])
    setNeuroState({})
    setSessionId(null)
    setDone(false)
    setChain([])

    // SSEではなくPOSTでfetchし、ReadableStreamで読む
    const res = await fetch('/api/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seed: seed.trim(), steps, llm, preset, mood, mood_power: moodPower }),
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
            setSessionId(ev.session_id)
          } else if (ev.type === 'step') {
            setStepList(prev => [...prev, ev])
            setNeuroState(ev.neuro_state ?? {})
          } else if (ev.type === 'done') {
            setChain(ev.chain)
            setDone(true)
          }
        } catch {}
      }
    }

    setRunning(false)
  }

  const stop = () => {
    esRef.current?.abort?.()
    setRunning(false)
  }

  const shareUrl = sessionId
    ? `${window.location.origin}/view/${sessionId}`
    : null

  return (
    <div className={styles.root}>
      {/* 設定パネル */}
      <aside className={styles.sidebar}>
        <h2 className={styles.sideTitle}>設定</h2>

        <div className={styles.field}>
          <label className={styles.label}>種（起点となる言葉）</label>
          <input
            className={styles.input}
            value={seed}
            onChange={e => setSeed(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && start()}
            placeholder="例: 孤独、春、机"
            disabled={running}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>LLM</label>
          <div className={styles.llmGroup}>
            {LLM_OPTIONS.map(opt => (
              <button
                key={opt.value}
                className={`${styles.llmBtn} ${llm === opt.value ? styles.llmActive : ''}`}
                style={llm === opt.value ? { '--c': opt.color } : {}}
                onClick={() => setLlm(opt.value)}
                disabled={running}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>ステップ数: {steps}</label>
          <input
            type="range" min={3} max={15} value={steps}
            onChange={e => setSteps(Number(e.target.value))}
            disabled={running}
            className={styles.range}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label}>プリセット</label>
          <select
            className={styles.select}
            value={preset}
            onChange={e => setPreset(e.target.value)}
            disabled={running}
          >
            {PRESET_OPTIONS.map(p => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>初期感情</label>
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
        </div>

        {mood && (
          <div className={styles.field}>
            <label className={styles.label}>感情強度: {moodPower.toFixed(1)}</label>
            <input
              type="range" min={0.5} max={5} step={0.5} value={moodPower}
              onChange={e => setMoodPower(Number(e.target.value))}
              disabled={running}
              className={styles.range}
            />
          </div>
        )}

        <button
          className={`${styles.startBtn} ${running ? styles.stopBtn : ''}`}
          onClick={running ? stop : start}
          disabled={!seed.trim() && !running}
        >
          {running ? '■ 停止' : '▶ 開始'}
        </button>

        {/* NeuroState */}
        {Object.keys(neuroState).length > 0 && (
          <div className={styles.neuroSection}>
            <h3 className={styles.neuroTitle}>NeuroState</h3>
            <NeuroBar state={neuroState} />
          </div>
        )}
      </aside>

      {/* メインビジュア */}
      <section className={styles.main}>
        {stepList.length === 0 && !running && (
          <div className={styles.empty}>
            <span className={styles.emptyIcon}>🔮</span>
            <p>種となる言葉を入力して、連想の旅を始めよう</p>
          </div>
        )}

        <ChainFlow steps={stepList} seed={seed} loading={running && stepList.length < steps} />

        {done && chain.length > 0 && (
          <div className={styles.summary}>
            <div className={styles.summaryChain}>
              {chain.join(' → ')}
            </div>
            {shareUrl && (
              <div className={styles.shareRow}>
                <span className={styles.shareLabel}>共有URL:</span>
                <a href={shareUrl} target="_blank" rel="noreferrer" className={styles.shareLink}>
                  {shareUrl}
                </a>
                <button
                  className={styles.copyBtn}
                  onClick={() => navigator.clipboard.writeText(shareUrl)}
                >
                  コピー
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
