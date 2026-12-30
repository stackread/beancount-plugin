#!/usr/bin/env bash
# Run all automatic checks of this repository.
#
# The CI (.github/workflows/tests.yml), the developer and the agents run this command. A change passes when this command exits 0.
#
# Usage:
#   tools/check.sh                run the parts python and ui at the same time. Each part writes
#                                 its own log. The logs come in a fixed order (python, then ui)
#                                 after both parts end.
#   tools/check.sh --part python  run only the part python
#   tools/check.sh --part ui      run only the part ui
#   tools/check.sh --serial       run the parts and the steps one after the other, with direct
#                                 output (for debugging)
#   tools/check.sh --page         also check that the shipped page is the build of its sources
#                                 (part ui). The CI uses it only for a pull request from
#                                 release/*.
#   tools/check.sh --page-run     also open each page of a fresh build of the page in Chromium,
#                                 with a Testbuch (part ui). The CI uses it only for a pull
#                                 request from release/*.
#   tools/check.sh --look URL [--look URL]
#                                 after the parts, also render each page and look for defects
#                                 (tools/ui_look.mjs)
#   tools/check.sh --base REF     compare the branch with this ref in steps 4 and 5 (part python).
#                                 The default is origin/main. The CI passes the base branch of
#                                 the pull request, or origin/main.
#   The flags combine, for example tools/check.sh --part ui --page.
#
# Part python:
#   1. Tests: pytest with pytest-xdist on more processes (-n auto --dist worksteal). It prints
#      the 10 slowest tests. It leaves out tests/test_docs_site.py, tests/docs_site/,
#      tests/test_issue_forms.py and tests/test_workflows.py: step 2 runs them. The tests also run
#      tools/check_ui_standard.py --all (tests/test_check_ui_standard.py) and
#      tools/gen_ui_types.py --check (tests/test_gen_ui_types.py).
#   2. Docs site. A broken link or anchor in docs/ fails a and c.
#      a. MkDocs, which GitHub Pages publishes: mkdocs build --strict into site/ (git ignores it),
#         tests/test_docs_site.py, tests/test_issue_forms.py and tests/test_workflows.py (all need
#         the group docs).
#      b. Install of docs-site: npm ci --ignore-scripts, but only when docs-site/node_modules is
#         missing or does not match package-lock.json, as in step 6. When the install fails, c and
#         d are skipped.
#      c. Build of docs-site with Docusaurus (npm run build) into docs-site/build/ (git ignores it).
#         When the build fails, d is skipped.
#      d. Tests of the built site: tests/docs_site/.
#   3. Size of the plugin: node tools/check_size.mjs --plugin. It fails when the files of plugin/
#      that git tracks, without plugin/mcp/beancount_mcp/webui/, have more bytes together than
#      limit 2 of tools/check_size.mjs (spec #455, Q12). The message names the 5 largest files.
#   4. Fragment of the branch: tools/check_branch.py fragment (spec #513, C2 and C16). It fails
#      when the changelog fragments do not fit to the files that the branch changes. A fragment
#      without a change in plugin/ or ui/ fails only in a pull request to main. Each other run
#      prints a note.
#   5. Content of a release PR: tools/check_branch.py release-pr (spec #513, C18). It fails when a
#      release PR changes more than a release may change. In each other run, it passes and prints
#      the reason.
#   Steps 4 and 5 compare with the base of --base. The docstring of tools/check_branch.py lists
#   each case.
# Part ui:
#   6. Install of ui: npm ci, but only when node_modules is missing or does not match
#      package-lock.json. After each npm ci, the step writes the SHA-256 of package-lock.json into
#      ui/node_modules/.check-lock-sha256. When the hash is missing or different, the step
#      runs npm ci and prints why. When the install fails, steps 7 to 9 are skipped.
#      When both parts run at the same time, this step runs before the parts start. Its output
#      comes before the logs of the parts. The reason: npm ci deletes node_modules, and
#      tests/test_ui_look.py of the part python reads it.
#   7. Build of ui: type check and build (npm run build).
#   8. Size of the page: node tools/check_size.mjs --build-page. It builds the page from the
#      sources into a temporary folder (vite build --mode page, with the gzip files of the
#      scripts). It fails when the files of the build have more bytes together than limit 1
#      of tools/check_size.mjs (spec #455, Q12). The message names the 5 largest files and the
#      5 largest packages of the bundle. The step measures the fresh build, not
#      plugin/mcp/beancount_mcp/webui/, and writes nothing into webui/. Steps 10b and 11 use the
#      same build: one run builds the page one time.
#   9. Tests of ui: npm test (Vitest). It prints the 10 slowest tests
#      (tools/vitest_slowest.mjs).
#   Steps 7 and 8 run one after the other, at the same time as step 9. Each side has its own
#   log. The logs come in a fixed order (build, size of the page, tests) after both sides end.
#   With --serial, the steps run one after the other.
#  10. Shipped page, only with --page:
#      a. node ui/scripts/page-hash.mjs --check. It fails when
#         plugin/mcp/beancount_mcp/webui/sources.sha256 does not match the sources in ui/.
#      b. node tools/check_page_build.mjs, only after a pass of a and of step 6. It compares
#         each file of the build of step 8 with webui/, without sources.sha256. Without the build
#         of step 8, it builds the page itself into a temporary folder.
#         It fails with the list of the files that differ. It writes nothing into webui/.
#         The page holds each script as a gzip file (assets/<name>.js.gz). The step compares
#         the bytes of the gzip files.
#      The repair of both is `npm --prefix ui ci`, then
#      `npm --prefix ui run build:page`. Only the release builds
#      and commits plugin/mcp/beancount_mcp/webui/ (dev/README.md, section "Make a release"). So
#      the CI uses --page only for a pull request from release/*.
#  11. Run of the built page, only with --page-run: node tools/check_page_run.mjs, only after a
#      pass of step 6. It uses the build of step 8. Without that build, it builds the page
#      itself into a temporary folder. tools/page_run_server.py serves the folder with a new
#      Testbuch, as open_ui does, also the gzip files of the scripts. Chromium opens each link of
#      the side menu, and on each page the states that only a click shows, for example a
#      popover. The step prints each page that it opened. It fails when a page or a state has an
#      error, for example a console error, a request with the status 404 or an icon that the page
#      does not hold. The comment block of tools/check_page_run.mjs lists each case and tells
#      what the step needs.
# After the parts:
#  12. Render and look for each --look URL. The page must already run (npm run dev). Playwright
#      and its Chromium must be installed (dev/README.md, section "Tests").
#
# The summary at the end gives the seconds of each step. No time fails a run. After the seconds,
# the summary gives the two sizes of steps 3 and 8 with their limits. The limits are in
# tools/check_size.mjs. Only a spec raises a limit (dev/README.md, section "Size limits").
#
# Exit code 0: all steps passed or were skipped with a reason. 1: a step failed. 2: usage error.

set -uo pipefail
cd "$(dirname "$0")/.." || exit 2

usage() {
  awk 'NR > 1 && /^#/ { sub(/^# ?/, ""); print; next } NR > 1 { exit }' "$0"
}

looks=()
base="origin/main"
page=0
page_run=0
part=""
serial=0
while [ $# -gt 0 ]; do
  case "$1" in
    --look)
      [ $# -ge 2 ] || { echo "--look needs a URL." >&2; exit 2; }
      looks+=("$2"); shift 2 ;;
    --base)
      [ $# -ge 2 ] || { echo "--base needs a ref, for example origin/main." >&2; exit 2; }
      base="$2"; shift 2 ;;
    --page)
      page=1; shift ;;
    --page-run)
      page_run=1; shift ;;
    --part)
      [ $# -ge 2 ] || { echo "--part needs python or ui." >&2; exit 2; }
      case "$2" in
        python|ui) part="$2" ;;
        *) echo "Unknown part: $2. Use python or ui." >&2; exit 2 ;;
      esac
      shift 2 ;;
    --serial)
      serial=1; shift ;;
    -h|--help)
      usage; exit 0 ;;
    *)
      echo "Unknown argument: $1. See tools/check.sh --help." >&2; exit 2 ;;
  esac
done

tmp="$(mktemp -d "${TMPDIR:-/tmp}/check.XXXXXX")" || exit 2
trap 'rm -rf "$tmp"' EXIT

parallel=0
if [ -z "$part" ] && [ "$serial" -eq 0 ]; then parallel=1; fi

# Processes of pytest. In the parallel mode, pytest and Vitest share the CPUs. On 4 CPU, -n auto
# and -n 2 took the same time in the parallel mode (165 s and 158 s against 160 s and 159 s, PR of
# ticket #332). Vitest holds the time. -n auto also uses more CPUs where a computer has them.
workers=auto

# Each part writes the result of each step to its own file: status, seconds, name. At its end, a
# part writes the file done-<part>. A part without it ended early, and the summary names it.
step() { printf '\n== %s\n' "$1"; }
run() {  # run <name> <command...>
  local name="$1"; shift
  local start=$SECONDS status
  if "$@"; then status=pass; else status=FAIL; fi
  local seconds=$((SECONDS - start))
  echo "-- $name: $status ($seconds s)"
  printf '%s\t%s\t%s\n' "$status" "$seconds" "$name" >> "$tmp/results-$results"
}
skip() {  # skip <name> <reason>
  echo "-- $1: skipped, $2"
  printf '%s\t%s\t%s\n' "skip" "-" "$1" >> "$tmp/results-$results"
}

run_pytest() {
  uv run --project plugin --group test pytest tests -q -n "$workers" --dist worksteal \
    --durations=10 --ignore=tests/test_docs_site.py --ignore=tests/docs_site \
    --ignore=tests/test_issue_forms.py --ignore=tests/test_workflows.py
}
docs_site() {
  NO_MKDOCS_2_WARNING=1 uv run --project plugin --group docs mkdocs build --strict --site-dir site &&
    uv run --project plugin --group docs --group test pytest tests/test_docs_site.py tests/test_issue_forms.py tests/test_workflows.py -q
}
# lock_hash <folder>: the SHA-256 of its package-lock.json.
lock_hash() {
  node -e 'process.stdout.write(require("crypto").createHash("sha256")
    .update(require("fs").readFileSync(process.argv[1])).digest("hex"))' "$1/package-lock.json"
}
# install_packages <folder> [flags of npm ci]: npm ci, only when it is necessary. After each npm ci,
# it writes the SHA-256 of package-lock.json into node_modules/.check-lock-sha256. A different or
# missing hash means that node_modules is older than package-lock.json. File times do not tell
# this: a git checkout changes them.
install_packages() {
  local folder="$1" current reason=""; shift
  local hash_file="$folder/node_modules/.check-lock-sha256"
  current="$(lock_hash "$folder")" || return 1
  if [ ! -d "$folder/node_modules" ]; then
    reason="node_modules is missing"
  elif [ ! -f "$hash_file" ]; then
    reason="node_modules has no hash of package-lock.json"
  elif [ "$(cat "$hash_file")" != "$current" ]; then
    reason="package-lock.json changed since the last npm ci"
  fi
  if [ -z "$reason" ]; then
    echo "node_modules matches package-lock.json: no npm ci."
    return 0
  fi
  echo "npm ci: $reason."
  (cd "$folder" && npm ci "$@") && printf '%s\n' "$current" > "$hash_file"
}
# last_step_failed: the last step of this part has the status FAIL.
last_step_failed() { [ "$(tail -n 1 "$tmp/results-$results" | cut -f 1)" = "FAIL" ]; }

# Steps 2b to 2d: the docs site in docs-site/. No package of the site runs a script at its install.
docs_site_build() { (cd docs-site && npm run build); }
docs_site_tests() {
  uv run --project plugin --group test pytest tests/docs_site -q -n "$workers" --dist worksteal --durations=5
}
docusaurus_site() {
  run "docs-site install" install_packages docs-site --ignore-scripts
  if last_step_failed; then
    skip "docs-site build" "the install failed"
    skip "docs-site tests" "the install failed"
    return
  fi
  run "docs-site build" docs_site_build
  if last_step_failed; then
    skip "docs-site tests" "the build failed"
    return
  fi
  run "docs-site tests" docs_site_tests
}
# Step 3: limit 2 of tools/check_size.mjs. The summary prints the line of the file.
plugin_size() { node tools/check_size.mjs --plugin --summary "$tmp/size-plugin"; }
# Steps 4 and 5: tools/check_branch.py. "--base=" keeps a ref that starts with "-" a value.
branch_fragment() {
  uv run --project plugin python tools/check_branch.py fragment "--base=$base"
}
release_pr() {
  uv run --project plugin python tools/check_branch.py release-pr "--base=$base"
}
part_python() {
  results=python
  step "python 1/5 Tests"
  run "pytest" run_pytest
  step "python 2/5 Docs site"
  run "docs site" docs_site
  docusaurus_site
  step "python 3/5 Size of the plugin"
  run "plugin size" plugin_size
  step "python 4/5 Fragment of the branch"
  run "branch fragment" branch_fragment
  step "python 5/5 Content of a release PR"
  run "release PR" release_pr
  : > "$tmp/done-python"
}

components=ui
# npm run build runs the type check (tsc --noEmit) before vite build.
build_components() { (cd "$components" && npm run build); }
test_components() {
  (cd "$components" && npm test -- --reporter=default --reporter=json --outputFile="$tmp/vitest.json")
}
ui_build() {
  step "ui 2/6 Build of ui"
  run "ui build" build_components
}
# Step 8: a fresh build of the page into this folder, then limit 1 of tools/check_size.mjs. The
# folder is not in the repository. Steps 10b and 11 use the build. The summary prints the line of
# the file size-page.
page_build="$tmp/page"
page_size() { node tools/check_size.mjs --build-page "$page_build" --summary "$tmp/size-page"; }
ui_page_size() {
  step "ui 3/6 Size of the page"
  run "page size" page_size
}
ui_tests() {
  step "ui 4/6 Tests of ui"
  run "ui tests" test_components
  node tools/vitest_slowest.mjs "$tmp/vitest.json" 10
}
# ui_install sets ui_ready to 1 when the build and the tests of ui can run.
ui_ready=0
ui_install() {
  results=ui
  local missing="$components/package.json is not on this branch"
  step "ui 1/6 Install of ui"
  if [ ! -f "$components/package.json" ]; then
    skip "ui install" "$missing"
    skip "ui build" "$missing"
    skip "page size" "$missing"
    skip "ui tests" "$missing"
  else
    run "ui install" install_packages "$components"
    if last_step_failed; then
      skip "ui build" "the install failed"
      skip "page size" "the install failed"
      skip "ui tests" "the install failed"
    else
      ui_ready=1
    fi
  fi
}
# Step 10: the hash of the sources, then the comparison with a fresh build of the page. The
# build is the build of step 8. When step 8 wrote no build, the script builds the page itself.
shipped_page() {
  node ui/scripts/page-hash.mjs --check || return 1
  if [ "$ui_ready" -ne 1 ]; then
    echo "The fresh build of the page needs the install of ui (step 6). It did not pass."
    return 1
  fi
  if [ -f "$page_build/index.html" ]; then
    node tools/check_page_build.mjs --built "$page_build"
  else
    node tools/check_page_build.mjs
  fi
}
# Step 11: open each page of a fresh build of the page in Chromium, with the build of step 8.
page_run_step() {
  if [ "$ui_ready" -ne 1 ]; then
    echo "The run of the built page needs the install of ui (step 6). It did not pass."
    return 1
  fi
  if [ -f "$page_build/index.html" ]; then
    node tools/check_page_run.mjs --built "$page_build"
  else
    node tools/check_page_run.mjs
  fi
}
part_ui() {
  results=ui
  # In the parallel mode of the parts, the main shell ran the install before the parts started.
  if [ "$parallel" -eq 0 ]; then ui_install; fi
  if [ "$ui_ready" -eq 1 ]; then
    if [ "$serial" -eq 1 ]; then
      ui_build
      ui_page_size
      ui_tests
    else
      # The build writes ui/dist/ and the page build writes a temporary folder. Vitest reads
      # neither, so the tests run at the same time as the two builds. The two builds run one
      # after the other: the tests take longer than both, so the size of the page adds no time.
      # Each side writes its own log and results. They follow in a fixed order (build, size of
      # the page, tests).
      echo "The build with the size of the page, and the tests of ui run at the same time."
      echo "Their logs follow when both end."
      # Ctrl-C stops the whole process group. In the parallel mode of the parts, the trap of the
      # main shell does this.
      if [ "$parallel" -eq 0 ]; then
        trap 'trap - INT; trap "" TERM; kill 0 2>/dev/null; exit 130' INT TERM
      fi
      { results=ui-build; ui_build; ui_page_size; } > "$tmp/ui-build.log" 2>&1 &
      local pid_build=$!
      { results=ui-tests; ui_tests; } > "$tmp/ui-tests.log" 2>&1 &
      local pid_tests=$!
      wait "$pid_build" || true
      wait "$pid_tests" || true
      if [ "$parallel" -eq 0 ]; then trap - INT TERM; fi
      cat "$tmp/ui-build.log" "$tmp/ui-tests.log"
      for name in build tests; do
        if [ -f "$tmp/results-ui-$name" ]; then
          cat "$tmp/results-ui-$name" >> "$tmp/results-ui"
        else
          printf '%s\t%s\t%s\n' "FAIL" "-" "ui $name ended early" >> "$tmp/results-ui"
        fi
      done
    fi
  fi
  step "ui 5/6 Shipped page"
  if [ "$page" -eq 1 ]; then
    run "shipped page" shipped_page
  else
    skip "shipped page" "no --page"
  fi
  step "ui 6/6 Run of the built page"
  if [ "$page_run" -eq 1 ]; then
    run "page run" page_run_step
  else
    skip "page run" "no --page-run"
  fi
  : > "$tmp/done-ui"
}

if [ "$parallel" -eq 1 ]; then
  # npm ci deletes ui/node_modules first. Tests of the part python read it
  # (tests/test_ui_look.py). So the install ends before the parts start.
  ui_install
  echo "The parts python and ui run at the same time (pytest -n $workers)."
  echo "Their logs follow when both parts end."
  part_python > "$tmp/python.log" 2>&1 &
  pid_python=$!
  part_ui > "$tmp/ui.log" 2>&1 &
  pid_ui=$!
  # Ctrl-C stops the whole process group: the parts, pytest and its workers, npm and Vitest.
  trap 'trap - INT; trap "" TERM; kill 0 2>/dev/null; exit 130' INT TERM
  wait "$pid_python" || true
  wait "$pid_ui" || true
  trap - INT TERM
  printf '\n######## Log of the part python\n'
  cat "$tmp/python.log"
  printf '\n######## Log of the part ui\n'
  cat "$tmp/ui.log"
else
  if [ "$part" != "ui" ]; then part_python; fi
  if [ "$part" != "python" ]; then part_ui; fi
fi

results=look
step "Render and look"
if [ ${#looks[@]} -eq 0 ]; then
  skip "look" "no --look URL"
else
  out="${TMPDIR:-/tmp}/check-look"
  mkdir -p "$out"
  i=0
  for url in "${looks[@]}"; do
    i=$((i + 1))
    run "look $url" node tools/ui_look.mjs "$url" "$out/look-$i.png"
    echo "   Screenshot: $out/look-$i.png. Open it and name at least one defect."
  done
fi

printf '\n== Summary: seconds of each step\n'
failed=()
for name in python ui look; do
  [ -f "$tmp/results-$name" ] || continue
  while IFS="$(printf '\t')" read -r status seconds step_name; do
    printf '%6s  %-4s  %s\n' "$seconds" "$status" "$step_name"
    if [ "$status" = "FAIL" ]; then failed+=("$step_name"); fi
  done < "$tmp/results-$name"
done
for name in python ui; do
  if [ "$part" = "$name" ] || [ -z "$part" ]; then
    if [ ! -f "$tmp/done-$name" ]; then
      printf '%6s  %-4s  %s\n' "-" "FAIL" "part $name ended early"
      failed+=("part $name")
    fi
  fi
done
echo "Total: $SECONDS s"

# The lines of tools/check_size.mjs: the size and the limit of the plugin and of the page.
if [ -f "$tmp/size-plugin" ] || [ -f "$tmp/size-page" ]; then
  printf '\n== Sizes: bytes of the installed plugin against the limits of spec #455\n'
  for name in plugin page; do
    if [ -f "$tmp/size-$name" ]; then cat "$tmp/size-$name"; fi
  done
fi

printf '\n'
if [ ${#failed[@]} -eq 0 ]; then
  echo "All checks passed."
  exit 0
fi
echo "Failed: ${failed[*]}"
exit 1
