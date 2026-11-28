#!/usr/bin/env bash
# --theme ID (#601): unset, the page picks (the season's theme in its window);
# set, the page is asked for that theme. A malformed id is refused.
#   bash tools/omarchy-plugin/agents-village-screensaver/tests/install/option-theme.sh (tests/test_install.sh runs them all)
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

bash "$INSTALL" --screensaver --theme 'North Pole' --dry-run >/dev/null 2>&1 && fail "bad --theme accepted" || ok "bad --theme refused"
bash "$INSTALL" --screensaver --theme northpole --dry-run >/dev/null 2>&1 && ok "--theme northpole taken" || fail "--theme northpole refused"

sandbox
mkdir -p "$HOME/.config/agents-ui"
echo '{ "server": "http://127.0.0.1:9" }' > "$HOME/.config/agents-ui/screensaver.json"
out=$(bash "$LAUNCHER" --dry-run 2>&1) || fail "launcher dry run exited: $out"
! grep -q "theme%3D" <<<"$out" && ok "launcher: no theme unless set, so the season's applies" || fail "theme: $out"
echo '{ "server": "http://127.0.0.1:9", "theme": "northpole" }' > "$HOME/.config/agents-ui/screensaver.json"
out=$(bash "$LAUNCHER" --dry-run 2>&1) || fail "launcher dry run exited: $out"
grep -q "theme%3Dnorthpole" <<<"$out" && grep -q "theme=northpole" <<<"$out" && ok "launcher asks the page for the theme when set" || fail "theme: $out"
rm -rf "$T"

finish
