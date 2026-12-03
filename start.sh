#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "[Lỗi] Chưa tìm thấy Node.js. Hãy cài Node.js trước:"
  echo "  - Ubuntu/Debian: sudo apt update && sudo apt install -y nodejs npm"
  echo "  - Arch/Omarchy:  sudo pacman -S --needed nodejs npm"
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "Đang cài đặt các gói phụ thuộc..."
  npm install
fi

echo "Đang khởi động PDF Formatter tại http://localhost:5173 ..."
npm run dev
