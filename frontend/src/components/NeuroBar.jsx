import styles from './NeuroBar.module.css'

const NEURO_CONFIG = {
  dopamine:   { label: 'ドーパミン',  color: '#f0c040', desc: '報酬・快感' },
  serotonin:  { label: 'セロトニン',  color: '#4caf50', desc: '安心・幸福' },
  oxytocin:   { label: 'オキシトシン', color: '#ce93d8', desc: '絆・共感' },
  gaba:       { label: 'GABA',        color: '#4dd0e1', desc: '落ち着き' },
  endorphin:  { label: 'エンドルフィン', color: '#42a5f5', desc: '高揚' },
  corruption: { label: 'コラプション', color: '#ef5350', desc: '不安定' },
}

export default function NeuroBar({ state = {}, compact = false }) {
  return (
    <div className={`${styles.container} ${compact ? styles.compact : ''}`}>
      {Object.entries(NEURO_CONFIG).map(([key, cfg]) => {
        const val = state[key] ?? 0
        const pct = Math.min(100, Math.round(val * 100))
        return (
          <div key={key} className={styles.row}>
            <div className={styles.label}>
              <span className={styles.name}>{cfg.label}</span>
              {!compact && <span className={styles.desc}>{cfg.desc}</span>}
            </div>
            <div className={styles.barWrap}>
              <div
                className={styles.bar}
                style={{ width: `${pct}%`, background: cfg.color }}
              />
            </div>
            <span className={styles.val}>{val.toFixed(2)}</span>
          </div>
        )
      })}
    </div>
  )
}
