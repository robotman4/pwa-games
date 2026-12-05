#!/bin/sh
# Usage: tools/coder.sh <game-slug> <task-file>
# Runs the local LLM agent (pi) non-interactively on a task. Log goes to .loop/<slug>-<task>.log
set -e
cd "$(dirname "$0")/.."
slug=$1; task=$2
[ -f "$task" ] || { echo "no task file $task"; exit 2; }
mkdir -p .loop
log=".loop/$slug-$(basename "$task" .md).log"
MODEL=${CODER_MODEL:-qwen4-35b-a3b-ud-iq4_xs}
prompt="You are working on the game in games/$slug/. Read AGENTS.md first, then do this task:

$(cat "$task")

When done, run: node tools/test.mjs $slug --quick
Fix every failure it reports, then rerun until it prints PASS. Finish with a 3-line summary of what you changed."
# ponytail: hard 40 min cap per task; a stuck local model gets killed and the task is re-planned smaller
timeout 2400 pi -p --no-session --approve --model "$MODEL" "$prompt" >"$log" 2>&1 || echo "coder exit $?" >>"$log"
tail -20 "$log"
