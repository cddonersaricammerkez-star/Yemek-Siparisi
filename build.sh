#!/bin/bash
set -e

echo "=== API Server derleniyor ==="
pnpm --filter @workspace/api-server run build

echo "=== Admin Paneli derleniyor ==="
PORT=3000 BASE_PATH=/admin-panel/ pnpm --filter @workspace/admin-panel run build

echo "=== Kurye Paneli derleniyor ==="
PORT=3001 BASE_PATH=/courier-panel/ pnpm --filter @workspace/courier-panel run build

echo "=== Müşteri Uygulaması derleniyor ==="
EXPO_PUBLIC_DOMAIN=yemek-siparisi--cddonersaricamm.replit.app \
  BASE_PATH=/mobile \
  pnpm --filter @workspace/mobile run build

echo "=== Derleme tamamlandı ==="
