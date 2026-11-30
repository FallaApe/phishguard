#!/usr/bin/env bash
# usage: ./bump.sh patch|minor|major "changelog message"
set -euo pipefail
cd "$(dirname "$0")"
TYPE=${1:-patch}; MSG=${2:-"update"}

node test/rules.node.js > /dev/null || { echo "Tests failing - fix first."; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "Commit your changes first (working tree not clean)."; exit 1; }

CUR=$(node -p "require('./manifest.json').version")
IFS=. read -r MA MI PA <<< "$CUR"
case $TYPE in
  major) MA=$((MA+1)); MI=0; PA=0;;
  minor) MI=$((MI+1)); PA=0;;
  patch) PA=$((PA+1));;
  *) echo "use patch|minor|major"; exit 1;;
esac
NEW="$MA.$MI.$PA"

node -e "
const fs=require('fs');
let m=fs.readFileSync('manifest.json','utf8').replace('\"version\": \"$CUR\"','\"version\": \"$NEW\"');
fs.writeFileSync('manifest.json',m);
let r=fs.readFileSync('rules.js','utf8').replace(\"VERSION: '$CUR'\",\"VERSION: '$NEW'\");
fs.writeFileSync('rules.js',r);
let c=fs.readFileSync('CHANGELOG.md','utf8');
const entry='<!-- bump-marker -->\n\n## $NEW - '+new Date().toISOString().slice(0,10)+'\n- $MSG';
fs.writeFileSync('CHANGELOG.md',c.replace('<!-- bump-marker -->',entry));
"

git add -A
git commit -m "chore: release v$NEW"
git tag -a "v$NEW" -m "PhishGuard $NEW: $MSG"
echo "Released v$NEW  ->  git push origin main --tags"
