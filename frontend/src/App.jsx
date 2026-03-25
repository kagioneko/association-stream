import { useState } from 'react'
import StreamPanel from './components/StreamPanel'
import ComparePanel from './components/ComparePanel'
import SessionList from './components/SessionList'
import styles from './App.module.css'

const TABS = ['single', 'compare', 'history']

export default function App() {
  const [tab, setTab] = useState('single')

  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.logo}>🧠</span>
          <h1 className={styles.title}>Association Stream</h1>
          <span className={styles.subtitle}>感情状態 × 連想チェーン</span>
        </div>
        <nav className={styles.nav}>
          {TABS.map(t => (
            <button
              key={t}
              className={`${styles.tab} ${tab === t ? styles.tabActive : ''}`}
              onClick={() => setTab(t)}
            >
              {t === 'single' ? 'シングル' : t === 'compare' ? 'LLM比較' : '履歴'}
            </button>
          ))}
        </nav>
      </header>

      <main className={styles.main}>
        {tab === 'single' && <StreamPanel />}
        {tab === 'compare' && <ComparePanel />}
        {tab === 'history' && <SessionList />}
      </main>
    </div>
  )
}
