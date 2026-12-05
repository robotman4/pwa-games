#!/bin/sh
# Usage: tools/coder.sh <game-slug> <task-file>
# Runs the local LLM agent (pi) non-interactively on a task.
# .loop/<slug>-<task>.log  = readable trail (tool calls + final answer), grows while the agent works.
# Kills the agent if there is no LLM/tool activity for 8 min (stall) or after 40 min total.
cd "$(dirname "$0")/.."
slug=$1; task=$2
[ -f "$task" ] || { echo "no task file $task"; exit 2; }
mkdir -p .loop
base=".loop/$slug-$(basename "$task" .md)"
log="$base.log"; events="$base.jsonl"
MODEL=${CODER_MODEL:-qwen4-35b-a3b-ud-iq4_xs}
prompt="You are working on the game in games/$slug/. Read AGENTS.md first, then do this task:

$(cat "$task")

When done, run: node tools/test.mjs $slug --quick
Fix every failure it reports, then rerun until it prints PASS. Finish with a 3-line summary of what you changed.
Never ask questions; nobody can answer. Make sensible decisions yourself."

# -ne: no extensions (an ask-user/approval tool blocks forever without a human). stdin closed for the same reason.
pi -p -ne --no-session --approve --mode json --model "$MODEL" "$prompt" </dev/null >"$events" 2>&1 &
pid=$!
start=$(date +%s)
while kill -0 $pid 2>/dev/null; do
  sleep 20
  now=$(date +%s); idle=$(( now - $(stat -f %m "$events") ))
  if [ $idle -gt 900 ]; then echo "STALLED: no activity for ${idle}s, killed" >>"$log"; kill $pid; break; fi
  if [ $(( now - start )) -gt 2400 ]; then echo "TIMEOUT: 40 min, killed" >>"$log"; kill $pid; break; fi
done
wait $pid; code=$?
# readable trail: every tool call, then the final assistant text
jq -r 'select(.type=="tool_execution_start") | "$ \(.toolName) \(.args|tostring|.[0:200])"' "$events" 2>/dev/null >>"$log"
jq -r 'select(.type=="agent_end" or .type=="message_end") | select(.message.role=="assistant") | .message.content[]? | select(.type=="text") | .text' "$events" 2>/dev/null | tail -15 >>"$log"
echo "exit $code, $(( $(date +%s) - start ))s, $(jq -s '[.[]|select(.type=="tool_execution_start")]|length' "$events" 2>/dev/null) tool calls" >>"$log"
tail -12 "$log"
