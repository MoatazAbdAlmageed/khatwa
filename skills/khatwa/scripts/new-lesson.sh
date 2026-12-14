#!/bin/sh
# Usage: new-lesson.sh <output folder> <file name without .html>
# Copies the engine into <folder>/assets (refreshing it) and starts <folder>/<name>.html from the template.
set -e
if [ $# -ne 2 ]; then
  echo "usage: $0 <output folder> <lesson-name>" >&2
  exit 2
fi
SKILL=$(cd "$(dirname "$0")/.." && pwd)
mkdir -p "$1/assets"
cp -R "$SKILL/assets/." "$1/assets/"
TARGET="$1/$2.html"
if [ -e "$TARGET" ]; then
  echo "$TARGET already exists; edit it instead." >&2
  exit 1
fi
cp "$SKILL/templates/lesson.html" "$TARGET"
echo "$TARGET"
