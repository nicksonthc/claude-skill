#!/usr/bin/env bash
# Link this repo's skills into ~/.claude/skills (flat: Claude Code reads one level).
# Skills live in skills/<category>/<name>/ or, for pinned paths, skills/<name>/.
#   ./link.sh            link every skill (run after a pull or a move)
#   ./link.sh a b        link only the named skills
#   ./link.sh --check    list links into this repo that no longer resolve
set -euo pipefail
repo="$(cd "$(dirname "$0")" && pwd)"
dest="${CLAUDE_SKILLS_DIR:-$HOME/.claude/skills}"
mkdir -p "$dest"

if [[ "${1:-}" == "--check" ]]; then
  for l in "$dest"/*; do
    [[ -L "$l" ]] || continue
    case "$(readlink "$l")" in "$repo"/*) [[ -e "$l" ]] || echo "broken: $l -> $(readlink "$l")";; esac
  done
  exit 0
fi

found=0
while IFS= read -r f; do
  dir="$(dirname "$f")"; name="$(basename "$dir")"
  [[ -L "$dir" ]] && continue
  if (( $# )); then printf '%s\n' "$@" | grep -qx "$name" || continue; fi
  if [[ -e "$dest/$name" && ! -L "$dest/$name" ]]; then echo "skip $name: $dest/$name is a real folder"; continue; fi
  ln -sfn "$dir" "$dest/$name"; found=$((found + 1))
done < <(find "$repo/skills" -mindepth 2 -maxdepth 3 -name SKILL.md -not -path '*/node_modules/*' | sort)
echo "linked $found skill(s) into $dest"
