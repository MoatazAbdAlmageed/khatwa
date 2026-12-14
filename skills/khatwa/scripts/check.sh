#!/bin/sh
# Usage: check.sh <lesson.html> [screenshot.png]
# Loads the lesson in headless Chrome, prints the problems the engine found, and screenshots every step at once.
set -e
if [ $# -lt 1 ]; then
  echo "usage: $0 <lesson.html> [screenshot.png]" >&2
  exit 2
fi
FILE=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
SHOT=${2:-${FILE%.html}.png}
CHROME=$(command -v google-chrome || command -v chromium || command -v chromium-browser || command -v chrome || true)
if [ -z "$CHROME" ]; then
  echo "Chrome or Chromium is needed for the check. Install one, or open the lesson with ?all=1 and look at it yourself." >&2
  exit 2
fi
if grep -qE '<script>[^<]' "$FILE"; then
  echo "problem: inline <script> found; keep scripts in assets/ (pages with a strict CSP block inline code)."
fi
FLAGS="--headless=new --disable-gpu --no-sandbox --allow-file-access-from-files --virtual-time-budget=8000"
DOM=$("$CHROME" $FLAGS --dump-dom "file://$FILE?check=1" 2>/dev/null)
READY=$(printf '%s' "$DOM" | grep -o 'data-ready="1"' | head -1)
PROBLEMS=$(printf '%s' "$DOM" | grep -o 'data-problems="[^"]*"' | head -1 | sed 's/^data-problems="//; s/"$//; s/&quot;/"/g')
if [ -z "$READY" ]; then
  echo "problem: the engine never finished loading (a script error, or assets/ missing next to the lesson)."
  exit 1
fi
"$CHROME" $FLAGS --hide-scrollbars --window-size=1100,9000 --screenshot="$SHOT" "file://$FILE?all=1" 2>/dev/null
echo "problems: $PROBLEMS"
echo "screenshot: $SHOT"
[ "$PROBLEMS" = "[]" ]
