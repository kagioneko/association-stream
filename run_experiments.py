"""
GeminiとCodexで連想実験を一括実行するスクリプト
結果はsessions/に保存される（共有URLで閲覧可）
"""
import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "cognitive-layer"))

# api.pyのロジックを再利用
sys.path.insert(0, str(Path(__file__).parent))
from api import StreamRequest, _run_stream

# 実験セット: 種 × プリセット/ムードの組み合わせ
EXPERIMENTS = [
    # ─── 地獄系（ダーク）───────────────────────────────
    {"seed": "地獄",     "steps": 8, "preset": "paranoid_reviewer"},
    {"seed": "地獄",     "steps": 8, "mood": "stress",     "mood_power": 3.0},
    {"seed": "地獄",     "steps": 8, "mood": "relaxation", "mood_power": 2.0},
    # ─── 孤独───────────────────────────────────────────
    {"seed": "孤独",     "steps": 8, "mood": "stress",     "mood_power": 3.0},
    {"seed": "孤独",     "steps": 8, "preset": "empathic_assistant"},
    # ─── 死────────────────────────────────────────────
    {"seed": "死",       "steps": 8, "preset": "stubborn_engineer"},
    {"seed": "死",       "steps": 8, "mood": "bonding",    "mood_power": 2.0},
    # ─── 絶望────────────────────────────────────────────
    {"seed": "絶望",     "steps": 8, "preset": "chaotic_founder"},
    {"seed": "絶望",     "steps": 8, "preset": "empathic_assistant"},
]

LLMS = ["gemini", "codex"]


async def run_one(seed, steps, llm, preset="", mood="", mood_power=2.0):
    label = f"[{llm}] 「{seed}」 " + (f"preset={preset}" if preset else f"mood={mood}")
    print(f"\n▶ {label}")

    req = StreamRequest(
        seed=seed, steps=steps, llm=llm,
        preset=preset, mood=mood, mood_power=mood_power
    )

    chain = []
    session_id = None
    async for raw in _run_stream(req):
        line = raw.replace("data: ", "").strip()
        if not line:
            continue
        try:
            ev = json.loads(line)
            if ev["type"] == "start":
                session_id = ev["session_id"]
            elif ev["type"] == "step":
                print(f"  {ev['from']} → {ev['to']}  ({ev['emotion']})")
                chain.append(ev["to"])
            elif ev["type"] == "done":
                chain = ev["chain"]
        except Exception:
            pass

    print(f"  完了: {' → '.join(chain)}")
    print(f"  共有URL: http://localhost:8765/view/{session_id}")
    return session_id


async def main():
    print("=" * 60)
    print("  Gemini & Codex 連想実験 バッチ実行")
    print("=" * 60)

    results = []
    for llm in LLMS:
        print(f"\n{'─'*60}")
        print(f"  LLM: {llm.upper()}")
        print(f"{'─'*60}")
        for exp in EXPERIMENTS:
            sid = await run_one(
                seed=exp["seed"],
                steps=exp.get("steps", 7),
                llm=llm,
                preset=exp.get("preset", ""),
                mood=exp.get("mood", ""),
                mood_power=exp.get("mood_power", 2.0),
            )
            results.append({"llm": llm, "session_id": sid, **exp})
            # LLMへの負荷を少し分散
            await asyncio.sleep(1)

    # 結果サマリーを保存
    summary_path = Path(__file__).parent / "experiment_results.json"
    summary_path.write_text(json.dumps(results, ensure_ascii=False, indent=2))
    print(f"\n{'='*60}")
    print(f"  全実験完了！ 結果: {summary_path}")
    print(f"  UIで確認: http://localhost:8765  → 履歴タブ")
    print(f"{'='*60}")


if __name__ == "__main__":
    asyncio.run(main())
