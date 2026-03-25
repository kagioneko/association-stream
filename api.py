"""association-stream Web API
FastAPI + SSE でリアルタイム連想ストリームを提供
"""
from __future__ import annotations

import asyncio
import json
import os
import re
import subprocess
import sys
import textwrap
import urllib.request
import uuid
from datetime import datetime
from pathlib import Path
from typing import AsyncGenerator

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

load_dotenv(Path(__file__).parent / ".env")

sys.path.insert(0, str(Path(__file__).parent.parent / "cognitive-layer"))
from cognitive_core.cognitive_integration import CognitiveIntegration

SESSIONS_DIR = Path(__file__).parent / "sessions"
SESSIONS_DIR.mkdir(exist_ok=True)

AI_LAB_ROOT = Path(__file__).parent.parent.parent  # /root/ai-lab

# OpenRouter 無料モデル一覧
OPENROUTER_MODELS: dict[str, str] = {
    "glm":      "z-ai/glm-4.5-air:free",
    "qwen":     "qwen/qwen3-coder:free",
    "nemotron": "nvidia/nemotron-3-super-120b-a12b:free",
    "gpt-oss":  "openai/gpt-oss-120b:free",
}

app = FastAPI(title="Association Stream API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Request Models ─────────────────────────────────────────────

class StreamRequest(BaseModel):
    seed: str
    steps: int = 7
    llm: str = "claude"  # "claude" | "gemini" | "codex"
    preset: str = ""
    mood: str = ""
    mood_power: float = 2.0


class CompareRequest(BaseModel):
    seed: str
    steps: int = 7
    llms: list[str] = ["claude", "gemini"]
    preset: str = ""
    mood: str = ""
    mood_power: float = 2.0


# ─── LLM呼び出し ─────────────────────────────────────────────────

def _call_openrouter(model_id: str, prompt: str) -> str:
    """OpenRouter API経由でLLMを呼び出す（429時はリトライ）"""
    import time
    api_key = os.environ.get("OPENROUTER_API_KEY", "")
    if not api_key:
        return ""

    payload = json.dumps({
        "model": model_id,
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": 4000,
    }).encode()

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": "https://association-stream.local",
        "X-Title": "Association Stream",
    }

    for attempt in range(3):
        req = urllib.request.Request(
            "https://openrouter.ai/api/v1/chat/completions",
            data=payload,
            headers=headers,
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                data = json.loads(resp.read())
                msg = data["choices"][0]["message"]
                content = msg.get("content")
                if content:
                    return content.strip()
                # thinking系モデルはreasoningにも答えが含まれることがある
                reasoning = msg.get("reasoning") or ""
                # reasoningの末尾付近からJSONを探す
                m = re.search(r"\{[\s\S]*?\}", reasoning[-800:])
                return m.group(0) if m else ""
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < 2:
                time.sleep(15 * (attempt + 1))
                continue
            return ""
        except Exception:
            return ""
    return ""


def _call_llm(llm: str, prompt: str) -> str:
    """指定LLMにプロンプトを送り、テキスト応答を返す"""
    if llm in OPENROUTER_MODELS:
        return _call_openrouter(OPENROUTER_MODELS[llm], prompt)

    if llm == "claude":
        cmd = ["claude", "-p", prompt]
    elif llm == "gemini":
        cmd = ["gemini", "-p", prompt]
    elif llm == "codex":
        cmd = ["codex", "exec", "--skip-git-repo-check", prompt]
    else:
        raise ValueError(f"Unknown LLM: {llm}")

    try:
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=90,
            cwd=str(AI_LAB_ROOT),
        )
        return result.stdout.strip()
    except subprocess.TimeoutExpired:
        return ""
    except Exception:
        return ""


def _next_association(word: str, snapshot: dict, llm: str) -> dict:
    """現在の認知状態を踏まえて次の連想単語を生成する"""
    state = snapshot["state"]
    biases = snapshot["biases"]
    policy = snapshot["policy"]

    state_summary = ", ".join(
        f"{k}={v:.2f}" for k, v in state.items() if v > 0.05
    ) or "フラット"
    bias_summary = (
        ", ".join(f"{k}={v:.2f}" for k, v in biases.items() if v > 0.1)
        or "なし"
    )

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

    raw = _call_llm(llm, prompt)
    m = re.search(r"\{[\s\S]*?\}", raw)
    if not m:
        return {"word": "？", "reason": "解析失敗", "emotion": "neutral", "power": 0.5}
    try:
        return json.loads(m.group(0))
    except json.JSONDecodeError:
        return {"word": "？", "reason": "解析失敗", "emotion": "neutral", "power": 0.5}


# ─── セッション保存 ──────────────────────────────────────────────

def _save_session(session_id: str, data: dict) -> None:
    path = SESSIONS_DIR / f"{session_id}.json"
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2))


def _load_session(session_id: str) -> dict | None:
    path = SESSIONS_DIR / f"{session_id}.json"
    if not path.exists():
        return None
    return json.loads(path.read_text())


# ─── ストリーム生成 ──────────────────────────────────────────────

async def _run_stream(req: StreamRequest) -> AsyncGenerator[str, None]:
    session_id = str(uuid.uuid4())
    ci = CognitiveIntegration(user_id=f"stream_{session_id[:8]}")

    if req.preset:
        ci.activate_preset(req.preset)
    if req.mood:
        ci.update(req.mood, power=req.mood_power)

    steps_data: list[dict] = []
    chain = [req.seed]
    current = req.seed

    yield f"data: {json.dumps({'type': 'start', 'session_id': session_id, 'seed': req.seed, 'llm': req.llm}, ensure_ascii=False)}\n\n"

    for i in range(1, req.steps + 1):
        snap = ci.snapshot()
        snap_dict = snap.to_dict()

        result = await asyncio.get_event_loop().run_in_executor(
            None, _next_association, current, snap_dict, req.llm
        )

        next_word = result.get("word", "？")
        emotion = result.get("emotion", "neutral")
        power = float(result.get("power", 0.5))

        if emotion != "neutral":
            ci.update(emotion, power=power)

        snap_after = ci.snapshot().to_dict()

        step_data = {
            "type": "step",
            "step": i,
            "from": current,
            "to": next_word,
            "reason": result.get("reason", ""),
            "emotion": emotion,
            "power": power,
            "neuro_state": snap_after["state"],
            "biases": snap_after.get("biases", {}),
            "llm": req.llm,
        }
        steps_data.append(step_data)
        chain.append(next_word)
        current = next_word

        yield f"data: {json.dumps(step_data, ensure_ascii=False)}\n\n"
        await asyncio.sleep(0)

    final_snap = ci.snapshot().to_dict()
    dominant_state = max(final_snap["state"].items(), key=lambda x: x[1])

    summary = {
        "type": "done",
        "session_id": session_id,
        "chain": chain,
        "dominant_state": dominant_state[0],
        "dominant_state_value": dominant_state[1],
    }
    yield f"data: {json.dumps(summary, ensure_ascii=False)}\n\n"

    _save_session(session_id, {
        "session_id": session_id,
        "created_at": datetime.now().isoformat(),
        "seed": req.seed,
        "llm": req.llm,
        "preset": req.preset,
        "mood": req.mood,
        "chain": chain,
        "steps": steps_data,
        "final_state": final_snap,
    })


# ─── API エンドポイント ──────────────────────────────────────────

@app.post("/api/stream")
async def stream_association(req: StreamRequest):
    return StreamingResponse(
        _run_stream(req),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.post("/api/compare")
async def compare_llms(req: CompareRequest):
    """複数LLMを並列実行してSSEでストリーミング"""

    async def _compare_gen():
        stream_reqs = [
            StreamRequest(
                seed=req.seed,
                steps=req.steps,
                llm=llm,
                preset=req.preset,
                mood=req.mood,
                mood_power=req.mood_power,
            )
            for llm in req.llms
        ]

        # 各LLMのジェネレーターを同時に進める
        gens = [_run_stream(r).__aiter__() for r in stream_reqs]
        active = list(range(len(gens)))

        while active:
            for idx in list(active):
                try:
                    event = await gens[idx].__anext__()
                    yield event
                except StopAsyncIteration:
                    active.remove(idx)

    return StreamingResponse(
        _compare_gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.get("/api/session/{session_id}")
async def get_session(session_id: str):
    data = _load_session(session_id)
    if data is None:
        return JSONResponse({"error": "Not found"}, status_code=404)
    return data


@app.get("/api/sessions")
async def list_sessions():
    sessions = []
    for path in sorted(SESSIONS_DIR.glob("*.json"), reverse=True)[:30]:
        try:
            data = json.loads(path.read_text())
            sessions.append({
                "session_id": data["session_id"],
                "created_at": data["created_at"],
                "seed": data["seed"],
                "llm": data["llm"],
                "chain": data["chain"],
                "dominant_state": data.get("final_state", {}).get("state", {}),
            })
        except Exception:
            continue
    return sessions


@app.get("/api/presets")
async def list_presets():
    """利用可能なプリセット一覧"""
    return [
        "neutral",
        "paranoid_reviewer",
        "empathic_assistant",
        "stubborn_engineer",
        "chaotic_founder",
        "misanthrope_ai",
        "yandere_ai",
        "altruist_ai",
        "psychopath_ai",
        "toddler",
        "adolescent",
        "traumatized_child",
        "secure_child",
    ]


@app.get("/api/llms")
async def list_llms():
    """利用可能なLLM一覧"""
    llms = [
        {"value": "claude",   "label": "Claude",   "color": "#f0a500"},
        {"value": "gemini",   "label": "Gemini",   "color": "#4285f4"},
        {"value": "codex",    "label": "Codex",    "color": "#10b981"},
        {"value": "glm",      "label": "GLM-4.5",  "color": "#c084fc"},
        {"value": "qwen",     "label": "Qwen3",    "color": "#f97316"},
        {"value": "nemotron", "label": "Nemotron", "color": "#22d3ee"},
        {"value": "gpt-oss",  "label": "GPT-OSS",  "color": "#a3e635"},
    ]
    return llms


# ─── フロントエンド配信 ──────────────────────────────────────────

dist_path = Path(__file__).parent / "frontend" / "dist"

if dist_path.exists():
    # SPAのフォールバック: /view/:id など全てindex.htmlに
    @app.get("/view/{session_id}")
    async def spa_view(session_id: str):
        return FileResponse(str(dist_path / "index.html"))

    app.mount("/", StaticFiles(directory=str(dist_path), html=True), name="static")
