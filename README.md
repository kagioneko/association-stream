# association-stream

感情状態（NeuroState）× 思考傾向（Bias）を乗せながら、単語の連想が連鎖していく「意識の流れ」をシミュレートする CLI ツール。

[NeuroState Engine](https://github.com/kagioneko/neurostate-engine) と [Cognitive Layer](https://github.com/kagioneko/cognitive-layer) を基盤として動作します。

---

## 概要

`association-stream` は、ある「種（seed）」となる言葉を入力すると、AI が現在の感情・認知状態を踏まえて次の連想語を生成し、それが連鎖していく様子を観察できるツールです。

同じ「孤独」という種でも、**stress 状態** なら `孤独 → 静寂 → 緊張 → 罠` へと向かい、**bonding 状態** なら `孤独 → 星 → 灯台 → 壁` へと向かう——という感情による連想の分岐を可視化します。

---

## 必要環境

- Python 3.10+
- [neurostate-engine](https://github.com/kagioneko/neurostate-engine)
- [cognitive-layer](https://github.com/kagioneko/cognitive-layer)（`../cognitive-layer/` に配置）
- Claude Code CLI（`claude` コマンドが使えること）

---

## インストール

```bash
# cognitive-layer と同階層に配置する場合
git clone https://github.com/kagioneko/association-stream
git clone https://github.com/kagioneko/cognitive-layer
```

---

## 使い方

```bash
# 基本
python3 stream.py 孤独

# ステップ数を指定
python3 stream.py 孤独 --steps 10

# ペルソナプリセットを使用
python3 stream.py 孤独 --preset paranoid_reviewer

# 初期感情状態を指定
python3 stream.py 孤独 --mood stress --mood-power 3.0

# 各ステップの NeuroState 数値を表示
python3 stream.py 孤独 --show-state
```

### オプション

| オプション | 説明 | デフォルト |
|-----------|------|----------|
| `seed` | 連想の種となる単語（必須） | — |
| `--steps` | 連想ステップ数 | 7 |
| `--preset` | ペルソナプリセット名 | なし |
| `--mood` | 初期感情イベント（`stress` / `relaxation` / `praise` / `bonding` / `criticism`） | なし |
| `--mood-power` | 初期感情の強度 | 2.0 |
| `--show-state` | 各ステップの NeuroState バーを表示 | false |

---

## 出力例

```
────────────────────────────────────────
  種: 孤独  |  ステップ数: 5
────────────────────────────────────────

Step 01  孤独  →  静寂
  「音がなくなる感覚」  [neutral power=0.5]

Step 02  静寂  →  余白
  「何もない空間への連想」  [relaxation power=0.6]
...

────────────────────────────────────────
  連想チェーン: 孤独 → 静寂 → 余白 → 息継ぎ → 静寂 → 息を潜める
  最終感情: gaba (0.72)
  支配的傾向: defensiveness (0.91)
────────────────────────────────────────
```

---

## 実験記録

実際に動かして得られた観察結果を [`docs/experiments.md`](docs/experiments.md) にまとめています。

代表的な発見:

- **stress 状態**では防衛的・被害的な連想で終わりやすい
- **criticism 3.0（中程度）が最も傷つく**——強い批判（6.0+）よりも中程度の批判の方が拒絶的な連想を生む
- **「地獄」は必ず「救済」から始まる**——底を知っている状態では上しかないという認知が働く
- **「絶望 + praise」はループする**——称賛されても種の感情的重力から抜け出せない

---

## 関連プロジェクト

| プロジェクト | 役割 |
|------------|------|
| [neurostate-engine](https://github.com/kagioneko/neurostate-engine) | ドーパミン・セロトニン等の感情状態モデル |
| [cognitive-layer](https://github.com/kagioneko/cognitive-layer) | 感情・バイアス・ポリシーの統合レイヤー |
| [bias-engine-mcp](https://github.com/kagioneko/bias-engine-mcp) | 思考バイアスエンジン（MCP サーバー） |

---

## ライセンス

MIT
