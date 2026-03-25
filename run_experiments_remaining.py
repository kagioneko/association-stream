"""
残り実験（エラー停止後の続き）を実行
"""
import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "cognitive-layer"))
sys.path.insert(0, str(Path(__file__).parent))
from api import StreamRequest, _run_stream

# 残り実験（孤独 empathic_assistant 以降）
REMAINING = [
    # ─── 孤独 (残り)
    {"seed": "孤独",  "steps": 8, "preset": "empathic_assistant", "llm": "gemini"},
    # ─── 死
    {"seed": "死",    "steps": 8, "preset": "stubborn_engineer",  "llm": "gemini"},
    {"seed": "死",    "steps": 8, "mood": "bonding", "mood_power": 2.0, "llm": "gemini"},
    # ─── 絶望
    {"seed": "絶望",  "steps": 8, "preset": "chaotic_founder",    "llm": "gemini"},
    {"seed": "絶望",  "steps": 8, "preset": "empathic_assistant", "llm": "gemini"},
    # ─── Codex 全部
    {"seed": "地獄",  "steps": 8, "preset": "paranoid_reviewer",  "llm": "codex"},
    {"seed": "地獄",  "steps": 8, "mood": "stress",    "mood_power": 3.0, "llm": "codex"},
    {"seed": "地獄",  "steps": 8, "mood": "relaxation","mood_power": 2.0, "llm": "codex"},
    {"seed": "孤独",  "steps": 8, "mood": "stress",    "mood_power": 3.0, "llm": "codex"},
    {"seed": "孤独",  "steps": 8, "preset": "empathic_assistant", "llm": "codex"},
    {"seed": "死",    "steps": 8, "preset": "stubborn_engineer",  "llm": "codex"},
    {"seed": "死",    "steps": 8, "mood": "bonding",   "mood_power": 2.0, "llm": "codex"},
    {"seed": "絶望",  "steps": 8, "preset": "chaotic_founder",    "llm": "codex"},
    {"seed": "絶望",  "steps": 8, "preset": "empathic_assistant", "llm": "codex"},
]

results = []

async def run_one(exp):
    seed     = exp["seed"]
    steps    = exp.get("steps", 8)
    llm      = exp["llm"]
    preset   = exp.get("preset", "")
    mood     = exp.get("mood", "")
    mood_power = exp.get("mood_power", 2.0)

    label = f"[{llm}] 「{seed}」 " + (f"preset={preset}" if preset else f"mood={mood}")
    print(f"\n▶ {label}", flush=True)

    req = StreamRequest(seed=seed, steps=steps, llm=llm, preset=preset, mood=mood, mood_power=mood_power)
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
                print(f"  {ev['from']} → {ev['to']}  ({ev['emotion']})", flush=True)
            elif ev["type"] == "done":
                chain = ev["chain"]
        except Exception:
            pass

    print(f"  完了: {' → '.join(chain)}", flush=True)
    print(f"  共有URL: http://localhost:8765/view/{session_id}", flush=True)
    results.append({**exp, "session_id": session_id, "chain": chain})
    return session_id


async def main():
    print("=" * 60, flush=True)
    print("  残り実験 バッチ実行", flush=True)
    print("=" * 60, flush=True)

    for exp in REMAINING:
        await run_one(exp)
        await asyncio.sleep(1)

    out_path = Path(__file__).parent / "experiment_results_remaining.json"
    out_path.write_text(json.dumps(results, ensure_ascii=False, indent=2))
    print(f"\n全完了！ → {out_path}", flush=True)


if __name__ == "__main__":
    asyncio.run(main())
