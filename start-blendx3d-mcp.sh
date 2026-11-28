#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Install Node.js: pkg install nodejs"; exit 1; }
command -v curl >/dev/null || { echo "Install curl: pkg install curl"; exit 1; }
command -v cloudflared >/dev/null || { echo "Install Cloudflare Tunnel: pkg install cloudflared"; exit 1; }
command -v openssl >/dev/null || { echo "Install OpenSSL: pkg install openssl"; exit 1; }
PORT="${BLENDX_PORT:-3333}"
TOKEN_FILE="$HOME/.blendx3d-mcp-token"
if [ ! -s "$TOKEN_FILE" ]; then
  (umask 077; openssl rand -hex 24 > "$TOKEN_FILE")
fi
export BLENDX_TOKEN="$(cat "$TOKEN_FILE")"
export PORT
HEALTH="http://127.0.0.1:$PORT/health"
if curl -fsS --max-time 2 "$HEALTH" 2>/dev/null | grep -q '"name":"blendx3d-mcp"'; then
  echo "BlendX3D bridge already running on port $PORT."
else
  if curl -fsS --max-time 2 "http://127.0.0.1:$PORT/" >/dev/null 2>&1; then
    echo "Port $PORT is already in use by another server. Stop it or set BLENDX_PORT=3334."
    exit 1
  fi
  HOST=127.0.0.1 nohup node server.js > "$HOME/blendx3d-mcp.log" 2>&1 &
  sleep 2
  if ! curl -fsS --max-time 3 "$HEALTH" 2>/dev/null | grep -q '"name":"blendx3d-mcp"'; then
    echo "Server failed to start. Check $HOME/blendx3d-mcp.log"
    exit 1
  fi
fi
echo
echo "IMPORTANT: BlendX3D AI Connect needs this TOKEN. Keep it private:"
cat "$TOKEN_FILE"
echo
echo "Opening temporary HTTPS tunnel on port $PORT with HTTP/2..."
LOG="$HOME/blendx3d-cloudflared.log"
: > "$LOG"
cloudflared tunnel --protocol http2 --url "http://127.0.0.1:$PORT" 2>&1 | tee "$LOG" &
TUNNEL_PID=$!
trap 'kill "$TUNNEL_PID" 2>/dev/null || true' EXIT INT TERM
for i in $(seq 1 90); do
  URL=$(grep -Eo 'https://[a-zA-Z0-9.-]+\.trycloudflare\.com' "$LOG" | head -n 1 || true)
  if [ -n "$URL" ]; then
    printf '{"url":"%s"}' "$URL" | curl -fsS -X POST "http://127.0.0.1:$PORT/public-url" -H 'content-type: application/json' --data-binary @- >/dev/null
    echo
    echo "BlendX3D URL: $URL"
    echo "In BlendX3D AI / MCP Connect: paste the base URL (without /mcp) and token."
    echo "MCP client endpoint: $URL/mcp (client must authenticate with token)."
    wait "$TUNNEL_PID"
    exit 0
  fi
  sleep 1
done
echo "Could not detect a tunnel URL; check $LOG"
exit 1
