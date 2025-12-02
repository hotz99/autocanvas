#!/usr/bin/env bash

set -euo pipefail

ACCESS_TOKEN=${1:-}
OUTPUT_PATH=${2:-"tests/test_data/courses.json"}
BASE_URL=${3:-"https://canvas.maastrichtuniversity.nl"}

if [[ -z "$ACCESS_TOKEN" ]]; then
  cat >&2 <<'USAGE'
Usage: scripts/fetch_courses.sh <canvas-access-token> [output-path] [base-url]

Examples:
  scripts/fetch_courses.sh <token>
  scripts/fetch_courses.sh <token> tmp/courses.json https://canvas.example.edu
USAGE
  exit 1
fi

require_cmd() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "Missing required command: $1" >&2
    exit 1
  fi
}

require_cmd curl
require_cmd jq

COURSES_PATH='/api/v1/courses?include[]=term&include[]=course_code&include[]=sis_course_id&enrollment_type=student'
PER_PAGE=100

timestamp() {
  date -u +"%Y-%m-%dT%H:%M:%SZ"
}

collect_courses() {
  local page=1
  local first=1
  local tmp_file
  tmp_file=$(mktemp)
  printf '[' >"$tmp_file"

  while true; do
    local url="${BASE_URL}${COURSES_PATH}&per_page=${PER_PAGE}&page=${page}"

    local response
    response=$(curl -sSfL \
      -H "Authorization: Bearer $ACCESS_TOKEN" \
      -H "Accept: application/json" \
      "$url")

    local count
    count=$(jq 'length' <<<"$response")

    if [[ "$count" -eq 0 ]]; then
      break
    fi

    while IFS= read -r line; do
      [[ -z "$line" || "$line" == "null" ]] && continue
      if [[ $first -eq 0 ]]; then
        printf ',\n' >>"$tmp_file"
      else
        first=0
      fi
      printf '%s' "$line" >>"$tmp_file"
    done < <(jq -c '.[]' <<<"$response")

    if [[ "$count" -lt "$PER_PAGE" ]]; then
      break
    fi

    page=$((page + 1))
  done

  printf '\n]' >>"$tmp_file"
  echo "$tmp_file"
}

courses_tmp=$(collect_courses)

mkdir -p "$(dirname "$OUTPUT_PATH")"

jq -n \
  --arg generatedAt "$(timestamp)" \
  --arg baseUrl "$BASE_URL" \
  --slurpfile courses "$courses_tmp" \
  '{generatedAt: $generatedAt, baseUrl: $baseUrl, courses: $courses[0]}' \
  >"$OUTPUT_PATH"

rm -f "$courses_tmp"

printf 'Saved %s courses to %s\n' "$(jq '.courses | length' "$OUTPUT_PATH")" "$OUTPUT_PATH"
