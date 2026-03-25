import styles from './ChainFlow.module.css'

const EMOTION_COLORS = {
  praise:      '#f0c040',
  bonding:     '#ce93d8',
  relaxation:  '#4caf50',
  stress:      '#ef5350',
  criticism:   '#ff7043',
  neutral:     '#8b949e',
}

const EMOTION_LABELS = {
  praise:      '称賛',
  bonding:     '絆',
  relaxation:  '安心',
  stress:      'ストレス',
  criticism:   '批判',
  neutral:     'ニュートラル',
}

export default function ChainFlow({ steps = [], seed = '', loading = false }) {
  if (steps.length === 0 && !loading) return null

  return (
    <div className={styles.container}>
      {/* 種 */}
      <div className={styles.node}>
        <div className={`${styles.bubble} ${styles.seed}`}>{seed}</div>
        <div className={styles.seedLabel}>種</div>
      </div>

      {steps.map((step, i) => {
        const color = EMOTION_COLORS[step.emotion] ?? '#8b949e'
        return (
          <div key={i} className={styles.stepGroup} style={{ '--accent': color }}>
            {/* 矢印 */}
            <div className={styles.arrowWrap}>
              <div className={styles.arrow} />
              <div className={styles.arrowLabel}>
                <span className={styles.reason}>{step.reason}</span>
                <span
                  className={styles.emotion}
                  style={{ color }}
                >
                  {EMOTION_LABELS[step.emotion] ?? step.emotion}
                </span>
              </div>
            </div>
            {/* 単語バブル */}
            <div className={`${styles.node} ${i === steps.length - 1 ? styles.latest : ''}`}>
              <div
                className={styles.bubble}
                style={{ borderColor: color }}
              >
                {step.to}
              </div>
              <div className={styles.stepNum}>#{step.step}</div>
            </div>
          </div>
        )
      })}

      {/* ローディング */}
      {loading && (
        <div className={styles.stepGroup}>
          <div className={styles.arrowWrap}>
            <div className={`${styles.arrow} ${styles.arrowPulse}`} />
          </div>
          <div className={styles.node}>
            <div className={`${styles.bubble} ${styles.thinking}`}>
              <span className={styles.dot} />
              <span className={styles.dot} />
              <span className={styles.dot} />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
