"""
キャラクタープリセット実験
misanthrope_ai / yandere_ai / altruist_ai / psychopath_ai × 全種 × Claude
"""
import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "cognitive-layer"))
sys.path.insert(0, str(Path(__file__).parent))
from api import StreamRequest, _run_stream

EXPERIMENTS = [
    # ─── 人間嫌いAI ─────────────────────────────────────
    {"seed": "孤独",  "preset": "misanthrope_ai", "llm": "gemini"},
    {"seed": "地獄",  "preset": "misanthrope_ai", "llm": "gemini"},
    {"seed": "愛",    "preset": "misanthrope_ai", "llm": "gemini"},
    # ─── ヤンデレAI ─────────────────────────────────────
    {"seed": "孤独",  "preset": "yandere_ai",     "llm": "gemini"},
    {"seed": "愛",    "preset": "yandere_ai",     "llm": "gemini"},
    {"seed": "別れ",  "preset": "yandere_ai",     "llm": "gemini"},
    # ─── 博愛AI ─────────────────────────────────────────
    {"seed": "孤独",  "preset": "altruist_ai",    "llm": "gemini"},
    {"seed": "地獄",  "preset": "altruist_ai",    "llm": "gemini"},
    {"seed": "憎しみ","preset": "altruist_ai",    "llm": "gemini"},
    # ─── サイコパスAI ────────────────────────────────────
    {"seed": "孤独",  "preset": "psychopath_ai",  "llm": "gemini"},
    {"seed": "愛",    "preset": "psychopath_ai",  "llm": "gemini"},
    {"seed": "死",    "preset": "psychopath_ai",  "llm": "gemini"},
]

results = []

async def run_one(exp):
    seed   = exp["seed"]
    preset = exp["preset"]
    llm    = exp["llm"]
    steps  = exp.get("steps", 8)

    print(f"\n▶ [{preset}] 「{seed}」", flush=True)

    req = StreamRequest(seed=seed, steps=steps, llm=llm, preset=preset)
    chain = []
    step_details = []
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
                print(f"  {ev['from']} → {ev['to']}  ({ev['emotion']})  「{ev['reason']}」", flush=True)
                step_details.append(ev)
            elif ev["type"] == "done":
                chain = ev["chain"]
        except Exception:
            pass

    print(f"  完了: {' → '.join(chain)}", flush=True)
    print(f"  URL: http://localhost:8765/view/{session_id}", flush=True)
    results.append({**exp, "session_id": session_id, "chain": chain, "steps": step_details})
    return session_id


async def main():
    print("=" * 60, flush=True)
    print("  キャラクタープリセット 連想実験", flush=True)
    print("=" * 60, flush=True)

    for exp in EXPERIMENTS:
        await run_one(exp)
        await asyncio.sleep(1)

    out = Path(__file__).parent / "experiment_results_characters.json"
    out.write_text(json.dumps(results, ensure_ascii=False, indent=2))
    print(f"\n全完了！ → {out}", flush=True)


if __name__ == "__main__":
    asyncio.run(main())
