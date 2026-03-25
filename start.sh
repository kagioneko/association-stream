#!/usr/bin/env bash
# Association Stream UI サーバー起動
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

# フロントエンドのビルド（distがなければ）
if [ ! -d frontend/dist ]; then
  echo "🔨 フロントエンドをビルド中..."
  (cd frontend && npm install && npm run build)
fi

echo "🚀 Association Stream を起動中..."
echo "   → http://localhost:8765"
echo ""

uvicorn api:app --host 0.0.0.0 --port 8765 --reload
