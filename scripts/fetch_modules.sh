#!/usr/bin/env bash

set -euo pipefail

ACCESS_TOKEN=${1:-}
OUTPUT_PATH=${2:-"tmp/modules-snapshot.json"}
BASE_URL=${3:-"https://canvas.maastrichtuniversity.nl"}
COURSE_LIMIT=${4:-}

if [[ -z "$ACCESS_TOKEN" ]]; then
  cat >&2 <<'USAGE'
Usage: scripts/fetch_modules.sh <canvas-access-token> [output-path] [base-url] [course-limit]

Examples:
  scripts/fetch_modules.sh <token>
  scripts/fetch_modules.sh <token> tmp/modules.json https://canvas.example.edu 25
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

PER_PAGE=100

append_page_param() {
  local base_path="$1"
  local page="$2"
  if [[ "$base_path" == *"?"* ]]; then
    printf '%s&per_page=%s&page=%s' "$base_path" "$PER_PAGE" "$page"
  else
    printf '%s?per_page=%s&page=%s' "$base_path" "$PER_PAGE" "$page"
  fi
}

fetch_paginated() {
  local relative_path="$1"
  local dest_file="$2"

  local page=1
  local first=1

  : >"$dest_file"
  printf '[' >"$dest_file"

  while true; do
    local url
    url=$(append_page_param "$relative_path" "$page")

    local response_file
    response_file=$(mktemp)

    curl -sSfL \
      -H "Authorization: Bearer $ACCESS_TOKEN" \
      -H "Accept: application/json" \
      "$BASE_URL$url" \
      -o "$response_file"

    local entry_count
    entry_count=$(jq 'length' "$response_file")

    if [[ "$entry_count" -eq 0 ]]; then
      rm -f "$response_file"
      break
    fi

    while IFS= read -r line; do
      [[ -z "$line" || "$line" == "null" ]] && continue
      if [[ $first -eq 0 ]]; then
        printf ',\n' >>"$dest_file"
      else
        first=0
      fi
      printf '%s' "$line" >>"$dest_file"
    done < <(jq -c '.[]' "$response_file")

    rm -f "$response_file"

    if [[ "$entry_count" -lt "$PER_PAGE" ]]; then
      break
    fi

    page=$((page + 1))
  done

  printf '\n]' >>"$dest_file"
}

timestamp() {
  date -u +"%Y-%m-%dT%H:%M:%SZ"
}

COURSES_PATH='/api/v1/courses?include[]=term&include[]=course_code&include[]=sis_course_id&enrollment_type=student'

courses_tmp=$(mktemp)
fetch_paginated "$COURSES_PATH" "$courses_tmp"

course_rows=()
while IFS= read -r line; do
  [[ -z "$line" || "$line" == "null" ]] && continue
  course_rows+=("$line")
done < <(jq -c '.[]' "$courses_tmp")
rm -f "$courses_tmp"

if [[ -n "$COURSE_LIMIT" ]]; then
  if ! [[ "$COURSE_LIMIT" =~ ^[0-9]+$ ]]; then
    echo "Course limit must be a positive integer" >&2
    exit 1
  fi
  if [[ ${#course_rows[@]} -gt "$COURSE_LIMIT" ]]; then
    course_rows=("${course_rows[@]:0:COURSE_LIMIT}")
  fi
fi

snapshot_tmp=$(mktemp)
printf '[' >"$snapshot_tmp"
first_entry=1

for course_json in "${course_rows[@]}"; do
  [[ -z "$course_json" ]] && continue
  course_id=$(jq -r '.id' <<<"$course_json")
  modules_tmp=$(mktemp)
  fetch_paginated \
    "/api/v1/courses/${course_id}/modules?include[]=items&include[]=content_details" \
    "$modules_tmp"

  entry=$(jq -n --argjson course "$course_json" --slurpfile modules "$modules_tmp" '{course: $course, modules: $modules[0]}')

  if [[ $first_entry -eq 0 ]]; then
    printf ',\n' >>"$snapshot_tmp"
  else
    first_entry=0
  fi
  printf '%s' "$entry" >>"$snapshot_tmp"

  rm -f "$modules_tmp"
done

printf '\n]' >>"$snapshot_tmp"

course_count=${#course_rows[@]}

mkdir -p "$(dirname "$OUTPUT_PATH")"

jq -n \
  --arg generatedAt "$(timestamp)" \
  --arg baseUrl "$BASE_URL" \
  --argjson courseCount "$course_count" \
  --slurpfile data "$snapshot_tmp" \
  '{generatedAt: $generatedAt, baseUrl: $baseUrl, courseCount: $courseCount, data: $data[0]}' \
  >"$OUTPUT_PATH"

rm -f "$snapshot_tmp"

printf 'Saved Canvas modules snapshot to %s\n' "$OUTPUT_PATH"
