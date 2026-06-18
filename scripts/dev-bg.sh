#!/usr/bin/env sh
# dev-bg.sh — 后台守护进程方式启动 h3c-config-studio 的 server (4000) + web (3030)
# 用法：
#   npm run dev:bg           # 启动（如已在运行则提示）
#   npm run dev:bg:stop      # 停止
#   npm run dev:bg:logs       # 查看日志（tail -f）
#   npm run dev:bg:status    # 查看状态

set -e
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
LOG_DIR="$ROOT_DIR/.dev-logs"
PID_DIR="$ROOT_DIR/.dev-pids"
mkdir -p "$LOG_DIR" "$PID_DIR"

WEB_PORT=3030
API_PORT=4000

# 判断端口是否被占用（返回 0=占用，1=空闲）
port_in_use() {
  lsof -i ":$1" -sTCP:LISTEN >/dev/null 2>&1
}

# 读取 pid（仅返回仍存活的 pid）
read_pid() {
  local name="$1"
  local pidfile="$PID_DIR/$name.pid"
  if [ -f "$pidfile" ]; then
    local pid
    pid=$(cat "$pidfile" 2>/dev/null || true)
    if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
      echo "$pid"
      return 0
    fi
  fi
  return 1
}

start_one() {
  local name="$1"
  local cwd="$2"
  local cmd="$3"
  local logfile="$LOG_DIR/$name.log"
  local pidfile="$PID_DIR/$name.pid"

  if read_pid "$name" >/dev/null; then
    echo "[$name] 已在运行 (pid $(cat "$pidfile"))"
    return 0
  fi

  echo "[$name] 启动中..."
  (
    cd "$cwd"
    nohup sh -c "$cmd" >"$logfile" 2>&1 &
    echo $! >"$pidfile"
    disown
  )

  sleep 1
  if read_pid "$name" >/dev/null; then
    echo "[$name] 已启动 (pid $(cat "$pidfile")) → 日志: $logfile"
  else
    echo "[$name] 启动失败，请查看日志: $logfile"
    return 1
  fi
}

cmd_start() {
  echo "=== H3C Config Studio 后台启动 ==="
  start_one "server" "$ROOT_DIR/server" "$ROOT_DIR/node_modules/.bin/tsx watch src/index.ts"
  start_one "web"    "$ROOT_DIR/web"    "$ROOT_DIR/node_modules/vite/bin/vite.js"
  echo ""
  echo "访问地址: http://localhost:${WEB_PORT}"
  echo "API 地址: http://localhost:${API_PORT}"
}

cmd_stop() {
  echo "=== 停止后台服务 ==="
  for name in server web; do
    local pidfile="$PID_DIR/$name.pid"
    if [ -f "$pidfile" ]; then
      local pid
      pid=$(cat "$pidfile" 2>/dev/null || true)
      if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
        kill "$pid" 2>/dev/null || true
        echo "[$name] 已停止 (pid $pid)"
      fi
      rm -f "$pidfile"
    else
      echo "[$name] 未运行"
    fi
  done
  # 兜底：按端口清理残留 vite/tsx
  pkill -f "vite/bin/vite" 2>/dev/null || true
  pkill -f "tsx.*dist/cli.mjs watch src/index" 2>/dev/null || true
}

cmd_logs() {
  local name="${1:-}"
  if [ -n "$name" ]; then
    tail -f "$LOG_DIR/$name.log" 2>/dev/null || echo "无 $name 日志"
  else
    tail -f "$LOG_DIR/server.log" "$LOG_DIR/web.log" 2>/dev/null
  fi
}

cmd_status() {
  echo "=== 服务状态 ==="
  for name in server web; do
    local pidfile="$PID_DIR/$name.pid"
    local port
    case "$name" in
      server) port=$API_PORT ;;
      web)    port=$WEB_PORT ;;
    esac
    local pid=""
    if [ -f "$pidfile" ]; then
      pid=$(cat "$pidfile" 2>/dev/null || true)
      if [ -n "$pid" ] && ! kill -0 "$pid" 2>/dev/null; then
        pid="(dead)"
      fi
    fi
    local port_status="down"
    port_in_use "$port" && port_status="up"
    printf "  %-8s  pid=%-8s  port=%-5s  %s\n" "$name" "${pid:-N/A}" "$port" "$port_status"
  done
}

case "${1:-}" in
  start)  cmd_start ;;
  stop)   cmd_stop ;;
  logs)   cmd_logs "${2:-}" ;;
  status) cmd_status ;;
  restart) cmd_stop; sleep 1; cmd_start ;;
  *)
    echo "用法: $0 {start|stop|restart|status|logs [name]}"
    exit 1
    ;;
esac
