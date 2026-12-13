wt() {
  local repoRoot
  repoRoot=$(git rev-parse --show-toplevel 2>/dev/null) || return 1

  command node "$repoRoot/wt" "$@"
}
