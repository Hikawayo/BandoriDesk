#!/usr/bin/env bash
set -euo pipefail

# BandoriDesk Overnight Autonomous Polish Runner (Bash)
# Usage:
#   ./scripts/overnight/run-overnight.sh --inspect-only
#   ./scripts/overnight/run-overnight.sh --max-rounds 6 --agent-cmd 'claude -p "{PROMPT}"'

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$REPO_ROOT"

MAX_ROUNDS=6
BRANCH="auto-polish/$(date +%Y%m%d)"
AGENT_CMD="${BANDORI_AGENT_CMD:-}"
INSPECT_ONLY=0
REQUIRE_CARGO=0
CARGO_TARGET="${CARGO_TARGET:-}"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --max-rounds) MAX_ROUNDS="$2"; shift 2 ;;
    --branch) BRANCH="$2"; shift 2 ;;
    --agent-cmd) AGENT_CMD="$2"; shift 2 ;;
    --inspect-only) INSPECT_ONLY=1; shift ;;
    --require-cargo) REQUIRE_CARGO=1; shift ;;
    --cargo-target) CARGO_TARGET="$2"; shift 2 ;;
    -h|--help)
      echo "Usage: $0 [--max-rounds N] [--branch NAME] [--agent-cmd CMD] [--inspect-only] [--require-cargo] [--cargo-target TARGET]"
      exit 0
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 2
      ;;
  esac
done

PYTHON_BIN="python3"
if ! command -v "$PYTHON_BIN" >/dev/null 2>&1; then
  PYTHON_BIN="python"
fi

# 1. Cleanliness & Branch Isolation
if [[ -n "$(git status --porcelain)" ]]; then
  echo "[ERROR] Working tree is dirty. Commit or stash changes before running overnight polish." >&2
  exit 1
fi

CURRENT_BRANCH="$(git rev-parse --abbrev-ref HEAD)"
if [[ "$CURRENT_BRANCH" == "main" || "$CURRENT_BRANCH" == "master" ]]; then
  if git show-ref --verify --quiet "refs/heads/$BRANCH"; then
    git checkout "$BRANCH"
  else
    git checkout -b "$BRANCH"
  fi
else
  BRANCH="$CURRENT_BRANCH"
fi

BASE_SHA="$(git rev-parse HEAD)"
mkdir -p .overnight
rm -f .overnight/CONVERGED

if [[ "$INSPECT_ONLY" -eq 0 && -z "$AGENT_CMD" ]]; then
  if command -v claude >/dev/null 2>&1; then
    AGENT_CMD='claude --print'
  elif command -v codex >/dev/null 2>&1; then
    AGENT_CMD='codex exec -'
  elif command -v agy >/dev/null 2>&1; then
    AGENT_CMD='agy run'
  else
    echo "[ERROR] No agent CLI found (claude/codex/agy) and --agent-cmd / BANDORI_AGENT_CMD not provided." >&2
    echo "        Run with --inspect-only to capture matrix screenshots without an agent loop." >&2
    exit 1
  fi
fi

check_readonly_paths() {
  local base_sha="$1"
  local bad=0
  local changed
  changed="$(git diff --name-only "$base_sha"; git ls-files --others --exclude-standard)"
  while IFS= read -r path; do
    [[ -z "$path" ]] && continue
    case "$path" in
      src-tauri/*|pipeline/*|.github/*|src/assets/bundled/*|package.json|package-lock.json)
        echo "[GATE FAIL] Read-only path modified: $path" >&2
        bad=1
        ;;
    esac
  done <<< "$changed"
  return "$bad"
}

run_cargo_gate() {
  if ! command -v cargo >/dev/null 2>&1; then
    if [[ "$REQUIRE_CARGO" -eq 1 ]]; then
      echo "[GATE FAIL] cargo not found on PATH" >&2
      return 1
    fi
    echo "[SKIP] cargo not installed; skipping cargo check (recorded for morning report)"
    echo "cargo_check: skipped (no cargo)" >> .overnight/GATE_NOTES.txt
    return 0
  fi

  local cargo_args=(check --manifest-path src-tauri/Cargo.toml)
  if [[ -n "$CARGO_TARGET" ]]; then
    cargo_args+=(--target "$CARGO_TARGET")
  fi

  local log_file=".overnight/cargo_check.log"
  if cargo "${cargo_args[@]}" >"$log_file" 2>&1; then
    echo "[PASS] cargo check"
    return 0
  fi

  if [[ "$REQUIRE_CARGO" -eq 0 ]] && grep -qiE "webkit2gtk|gtk\+-3\.0|failed to run custom build command|linker .* not found" "$log_file"; then
    echo "[SKIP] cargo check missing Linux GTK/MinGW system deps (recorded for morning report)"
    echo "cargo_check: skipped (missing native GTK/WebKit2GTK or Windows target toolchain)" >> .overnight/GATE_NOTES.txt
    return 0
  fi

  cat "$log_file" >&2
  return 1
}

rollback_round() {
  local base_sha="$1"
  local round_num="$2"
  local reason="$3"
  git reset --hard "$base_sha" >/dev/null
  git clean -fd -e .overnight >/dev/null
  echo "- Round $round_num reverted ($reason)" >> .overnight/REVERT_LOG.md
  echo "[REVERTED] Round $round_num rolled back to $base_sha ($reason)"
}

KEPT_COUNT=0
REVERT_COUNT=0
ROUNDS_RUN=0

for ((round = 1; round <= MAX_ROUNDS; round++)); do
  ROUNDS_RUN="$round"
  ROUND_BASE_SHA="$(git rev-parse HEAD)"
  BEFORE_DIR=".overnight/round-${round}/before"
  AFTER_DIR=".overnight/round-${round}/after"

  echo "=== Round $round/$MAX_ROUNDS (base $ROUND_BASE_SHA) ==="
  "$PYTHON_BIN" scripts/overnight/inspect_ui.py --out-dir "$BEFORE_DIR" --gate || true

  if [[ "$INSPECT_ONLY" -eq 1 ]]; then
    echo "[INFO] --inspect-only finished; screenshots saved to $BEFORE_DIR"
    break
  fi

  PROMPT_FILE=".overnight/round-${round}/prompt.txt"
  cat > "$PROMPT_FILE" <<EOF
请严格阅读并执行以下文件中的 BandoriDesk 过夜迭代规范：
- 规范文件：scripts/overnight/program.md
- 项目记忆：PROJECT_MEMORY.md
- 本轮巡检结果：${BEFORE_DIR}/report.json 与 ${BEFORE_DIR}/*.png
- 历史待办：.overnight/UX_BACKLOG.md（如存在）

当前处于 Round ${round}/${MAX_ROUNDS}，分支 ${BRANCH}（基线 ${ROUND_BASE_SHA}）。
请审阅 ${BEFORE_DIR} 截图并更新 .overnight/UX_BACKLOG.md：
- 若已无 P0/P1 且 P2 收益极低，请创建 .overnight/CONVERGED 文件写明收敛原因并结束，不要凑数改动；
- 否则只认领 1 个（最多 2 个紧密关联的）最高优先级条目，在 Writable Scope 内做最小修复，并用一句话说明假设；
- 严禁修改 src-tauri/**、pipeline/**、.github/**、src/assets/bundled/**、package.json；
- 外层脚本会在你结束后自动执行 npm run build、cargo check、after 截图门禁及原子提交或自动回滚。
EOF

  if ! bash -c "$AGENT_CMD" < "$PROMPT_FILE"; then
    rollback_round "$ROUND_BASE_SHA" "$round" "agent exited non-zero"
    REVERT_COUNT=$((REVERT_COUNT + 1))
    continue
  fi

  if [[ -f .overnight/CONVERGED ]]; then
    echo "[CONVERGED] Agent requested early convergence: $(cat .overnight/CONVERGED)"
    break
  fi

  if [[ -z "$(git status --porcelain)" && "$(git rev-parse HEAD)" == "$ROUND_BASE_SHA" ]]; then
    echo "[INFO] No code changes made in Round $round; stopping early."
    break
  fi

  if ! check_readonly_paths "$ROUND_BASE_SHA"; then
    rollback_round "$ROUND_BASE_SHA" "$round" "modified read-only path"
    REVERT_COUNT=$((REVERT_COUNT + 1))
    continue
  fi

  if ! npm run build > ".overnight/round-${round}/build.log" 2>&1; then
    cat ".overnight/round-${round}/build.log" >&2
    rollback_round "$ROUND_BASE_SHA" "$round" "npm run build failed"
    REVERT_COUNT=$((REVERT_COUNT + 1))
    continue
  fi

  if ! run_cargo_gate; then
    rollback_round "$ROUND_BASE_SHA" "$round" "cargo check failed"
    REVERT_COUNT=$((REVERT_COUNT + 1))
    continue
  fi

  if ! "$PYTHON_BIN" scripts/overnight/inspect_ui.py --out-dir "$AFTER_DIR" --gate; then
    rollback_round "$ROUND_BASE_SHA" "$round" "Playwright/pixel gate failed"
    REVERT_COUNT=$((REVERT_COUNT + 1))
    continue
  fi

  if [[ -n "$(git status --porcelain)" ]]; then
    git add -A
    git commit -m "polish(overnight): round ${round} ux & visual polish"
  fi
  KEPT_COUNT=$((KEPT_COUNT + 1))
  echo "[KEPT] Round $round passed all gates at $(git rev-parse --short HEAD)"
done

HEAD_SHA="$(git rev-parse HEAD)"
REPORT_PATH=".overnight/MORNING_REPORT.md"
if [[ "$INSPECT_ONLY" -eq 0 && ! -f "$REPORT_PATH" ]]; then
  cat > "$REPORT_PATH" <<EOF
# BandoriDesk 过夜迭代报告（$(date +%Y-%m-%d)）

- 分支：\`${BRANCH}\`（基线 \`${BASE_SHA:0:7}\` -> 当前 \`${HEAD_SHA:0:7}\`）
- 执行概况：共跑 ${ROUNDS_RUN} 轮｜保留 ${KEPT_COUNT} 个 Commit｜回滚 ${REVERT_COUNT} 次

## 已保留改动
$(git log --oneline "${BASE_SHA}..${HEAD_SHA}" | sed 's/^/- /')

## 回滚记录
$(cat .overnight/REVERT_LOG.md 2>/dev/null || echo "- 无")
EOF
fi

echo "Done. Branch=${BRANCH} Base=${BASE_SHA:0:7} Head=${HEAD_SHA:0:7} Kept=${KEPT_COUNT} Reverted=${REVERT_COUNT}"
