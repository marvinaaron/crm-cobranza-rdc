#!/usr/bin/env bash
# Arranca el sitio en local de forma confiable (build + next start).
# next dev se cuelga en este entorno; este script siempre responde.
#
# Uso:
#   npm run local          → compila y arranca
#   npm run local:quick    → arranca sin recompilar (si ya existe .next)

set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PORT=3000
HOST="0.0.0.0"
BASE="http://127.0.0.1:${PORT}"

echo "→ Deteniendo procesos en puertos 3000 y 3099…"
for port in 3000 3099; do
  pids=$(lsof -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)
  if [ -n "$pids" ]; then
    kill $pids 2>/dev/null || true
    sleep 0.5
  fi
done

# Solo reutilizar .next si hay BUILD_ID (carpeta vacía/cache no sirve).
if [ "${SKIP_BUILD:-}" = "1" ] && [ -f .next/BUILD_ID ]; then
  echo "→ Usando compilación existente (.next)"
else
  if [ "${SKIP_BUILD:-}" = "1" ] && [ -d .next ] && [ ! -f .next/BUILD_ID ]; then
    echo "→ .next incompleto (sin BUILD_ID). Recompilando…"
  else
    echo "→ Compilando (npm run build)…"
  fi
  npm run build
fi

if [ ! -f .next/BUILD_ID ]; then
  echo "✗ Falló el build: no existe .next/BUILD_ID. No se puede arrancar."
  exit 1
fi

echo ""
echo "  → Arrancando Next en ${BASE} …"
echo "  Detener: Ctrl+C"
echo ""

# Arranca y solo entonces confirma que responde.
node node_modules/next/dist/bin/next start -H "$HOST" -p "$PORT" &
SERVER_PID=$!

ok=0
for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    echo "✗ El proceso de Next terminó antes de quedar listo."
    wait "$SERVER_PID" || true
    exit 1
  fi
  if curl -sf --max-time 2 "${BASE}/" >/dev/null 2>&1 \
    || curl -sf --max-time 2 "${BASE}/login" >/dev/null 2>&1; then
    ok=1
    break
  fi
  sleep 0.5
done

if [ "$ok" != "1" ]; then
  echo "✗ Next no respondió en ${BASE} tras ~10s. Revisa la salida de arriba."
  kill "$SERVER_PID" 2>/dev/null || true
  wait "$SERVER_PID" 2>/dev/null || true
  exit 1
fi

echo ""
echo "  ✓ Servidor listo. Abre en Safari:"
echo ""
echo "    ${BASE}/herramientas/rfc"
echo "    ${BASE}/"
echo ""
echo "  También funciona: http://localhost:${PORT}"
echo ""

wait "$SERVER_PID"
