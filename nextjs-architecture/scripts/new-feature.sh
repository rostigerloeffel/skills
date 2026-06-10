#!/usr/bin/env bash
# new-feature.sh — scaffolds a feature slice from src/features/_template.
# Usage: bash scripts/new-feature.sh <project-root> <feature-name-kebab-case>
set -euo pipefail

PROJECT="${1:?Usage: new-feature.sh <project-root> <feature-name>}"
NAME="${2:?Usage: new-feature.sh <project-root> <feature-name>}"

# Validate kebab-case
if ! echo "$NAME" | grep -Eq '^[a-z][a-z0-9]*(-[a-z0-9]+)*$'; then
  echo "ERROR: feature name must be kebab-case (e.g. 'invoice', 'user-profile'), got: $NAME"
  exit 1
fi

TEMPLATE="$PROJECT/src/features/_template"
TARGET="$PROJECT/src/features/$NAME"

[ -d "$TEMPLATE" ] || { echo "ERROR: $TEMPLATE missing — run setup.sh first"; exit 1; }
[ -d "$TARGET" ] && { echo "ERROR: feature '$NAME' already exists"; exit 1; }

# Derive casings: user-profile -> UserProfile / userProfile
PASCAL="$(echo "$NAME" | awk -F- '{for(i=1;i<=NF;i++) printf toupper(substr($i,1,1)) substr($i,2)}')"
CAMEL="$(echo "${PASCAL:0:1}" | tr '[:upper:]' '[:lower:]')${PASCAL:1}"

cp -r "$TEMPLATE" "$TARGET"

# Replace placeholders in file contents
find "$TARGET" -type f \( -name '*.ts' -o -name '*.tsx' -o -name '*.md' \) | while read -r f; do
  sed -i.bak \
    -e "s/__FEATURE_NAME__/$NAME/g" \
    -e "s/__FEATURE_PASCAL__/$PASCAL/g" \
    -e "s/__FEATURE_CAMEL__/$CAMEL/g" \
    "$f" && rm -f "$f.bak"
done

# Rename placeholder files
for f in "$TARGET/__FEATURE_NAME__.test.ts" "$TARGET/components/__FEATURE_NAME__-list.tsx"; do
  [ -f "$f" ] && mv "$f" "$(echo "$f" | sed "s/__FEATURE_NAME__/$NAME/g")"
done

echo "Created src/features/$NAME:"
find "$TARGET" -type f | sed "s|$PROJECT/||" | sort
echo ""
echo "Next: fill in schema.ts first, then README.md, then run 'pnpm check'."
