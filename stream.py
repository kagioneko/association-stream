"""
連想ストリーム CLI

感情状態（NeuroState）× 思考傾向（Bias）を乗せながら
単語の連想が連鎖していく「意識の流れ」をシミュレートする。

使い方:
    python3 stream.py 孤独
    python3 stream.py 孤独 --steps 10
    python3 stream.py 孤独 --preset paranoid_reviewer
    python3 stream.py 孤独 --mood stress --mood-power 3.0
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import textwrap
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "cognitive-layer"))

from cognitive_core.cognitive_integration import CognitiveIntegration

# NeuroState → 表示色（ANSIカラー）
_STATE_COLORS = {
    "dopamine":      "\033[93m",   # 黄: 報酬・快感
    "serotonin":     "\033[92m",   # 緑: 安心・幸福
    "oxytocin":      "\033[95m",   # マゼンタ: 絆・共感
    "gaba":          "\033[96m",   # シアン: 落ち着き
    "endorphin":     "\033[94m",   # 青: 高揚
    "corruption":    "\033[91m",   # 赤: 不安定
}
_RESET = "\033[0m"
_BOLD  = "\033[1m"
_DIM   = "\033[2m"


def _claude(prompt: str) -> str:
    """claude -p でLLMを呼ぶ"""
    result = subprocess.run(
        ["claude", "-p", prompt],
        capture_output=True, text=True, timeout=60
    )
    return result.stdout.strip()


def _next_association(word: str, snapshot: dict) -> dict:
    """現在の認知状態を踏まえて次の連想単語を生成する"""
    state   = snapshot["state"]
    biases  = snapshot["biases"]
    policy  = snapshot["policy"]

    # 主要な感情状態を要約
    state_summary = ", ".join(
        f"{k}={v:.2f}" for k, v in state.items()
        if v > 0.05
    )
    bias_summary = ", ".join(
        f"{k}={v:.2f}" for k, v in biases.items()
        if v > 0.1
    ) or "なし"

    prompt = textwrap.dedent(f"""
        あなたは今、以下の感情・思考状態にあります。

        感情状態: {state_summary}
        思考傾向（バイアス）: {bias_summary}
        防衛度: {policy.get('defensiveness', 0):.2f}
        開放性: {policy.get('openness_to_contradiction', 0):.2f}
        温かさ: {policy.get('warmth', 0):.2f}

        「{word}」という言葉から、今のあなたの感情状態で最も自然に連想される言葉を1つ答えてください。

        以下のJSON形式のみで返答してください（説明不要）:
        {{
          "word": "連想した単語",
          "reason": "なぜその言葉を連想したか（15字以内）",
          "emotion": "praise / criticism / bonding / stress / relaxation / neutral のいずれか",
          "power": 0.5
        }}
    """).strip()

    raw = _claude(prompt)

    # JSON抽出
    import re
    m = re.search(r"\{[\s\S]*?\}", raw)
    if not m:
        return {"word": "？", "reason": "解析失敗", "emotion": "neutral", "power": 0.5}
    try:
        return json.loads(m.group(0))
    except json.JSONDecodeError:
        return {"word": "？", "reason": "解析失敗", "emotion": "neutral", "power": 0.5}


def _render_state(state: dict) -> str:
    """NeuroStateをカラー付きバーで表示"""
    bars = []
    for key, color in _STATE_COLORS.items():
        val = state.get(key, 0)
        filled = int(val * 10)
        bar = "█" * filled + "░" * (10 - filled)
        bars.append(f"  {color}{key:12}{_RESET} {bar} {val:.2f}")
    return "\n".join(bars)


def _render_step(step: int, word: str, result: dict, snapshot: dict) -> None:
    """1ステップの結果を表示"""
    next_word = result["word"]
    reason    = result["reason"]
    emotion   = result["emotion"]
    power     = result["power"]

    # 感情イベントの色
    emotion_colors = {
        "praise": "\033[93m", "bonding": "\033[95m", "relaxation": "\033[92m",
        "stress": "\033[91m", "criticism": "\033[91m", "neutral": "\033[37m",
    }
    ec = emotion_colors.get(emotion, "\033[37m")

    print(f"\n{_BOLD}Step {step:02d}{_RESET}  "
          f"{_BOLD}{word}{_RESET}  →  {_BOLD}{next_word}{_RESET}")
    print(f"  {_DIM}「{reason}」  [{ec}{emotion}{_RESET}{_DIM} power={power:.1f}]{_RESET}")


def run(
    seed: str,
    steps: int = 7,
    preset: str | None = None,
    mood: str | None = None,
    mood_power: float = 2.0,
    show_state: bool = False,
) -> None:
    ci = CognitiveIntegration(user_id="stream")

    # 初期状態のセットアップ
    if preset:
        ci.activate_preset(preset)
        print(f"ペルソナ: {_BOLD}{preset}{_RESET}")
    if mood:
        ci.update(mood, power=mood_power)
        print(f"初期感情: {_BOLD}{mood}{_RESET} (power={mood_power})")

    print(f"\n{_BOLD}{'─' * 40}{_RESET}")
    print(f"  種: {_BOLD}{seed}{_RESET}  |  ステップ数: {steps}")
    print(f"{_BOLD}{'─' * 40}{_RESET}")

    if show_state:
        snap = ci.snapshot()
        print(_render_state(snap.to_dict()["state"]))

    chain = [seed]
    current = seed

    for i in range(1, steps + 1):
        snap = ci.snapshot()
        result = _next_association(current, snap.to_dict())

        next_word = result.get("word", "？")
        emotion   = result.get("emotion", "neutral")
        power     = float(result.get("power", 0.5))

        _render_step(i, current, result, snap.to_dict())

        # NeuroState を更新
        if emotion != "neutral":
            ci.update(emotion, power=power)

        if show_state:
            snap2 = ci.snapshot()
            print(_render_state(snap2.to_dict()["state"]))

        chain.append(next_word)
        current = next_word

    # 最終サマリー
    print(f"\n{_BOLD}{'─' * 40}{_RESET}")
    print(f"  連想チェーン: {' → '.join(chain)}")

    final = ci.snapshot().to_dict()
    dominant = max(final["state"].items(), key=lambda x: x[1])
    dominant_policy = max(final["policy"].items(), key=lambda x: x[1])
    print(f"  最終感情: {_BOLD}{dominant[0]}{_RESET} ({dominant[1]:.2f})")
    print(f"  支配的傾向: {_BOLD}{dominant_policy[0]}{_RESET} ({dominant_policy[1]:.2f})")
    print(f"{_BOLD}{'─' * 40}{_RESET}\n")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="感情状態を乗せた連想ストリームCLI"
    )
    parser.add_argument("seed", help="連想の種になる単語")
    parser.add_argument("--steps", type=int, default=7, help="連想ステップ数（デフォルト: 7）")
    parser.add_argument("--preset", default="", help="ペルソナプリセット名")
    parser.add_argument("--mood", default="", help="初期感情イベント (stress/relaxation/praise/bonding/criticism)")
    parser.add_argument("--mood-power", type=float, default=2.0, help="初期感情の強度 (デフォルト: 2.0)")
    parser.add_argument("--show-state", action="store_true", help="各ステップのNeuroStateを表示")
    args = parser.parse_args()

    run(
        seed=args.seed,
        steps=args.steps,
        preset=args.preset or None,
        mood=args.mood or None,
        mood_power=args.mood_power,
        show_state=args.show_state,
    )


if __name__ == "__main__":
    main()
