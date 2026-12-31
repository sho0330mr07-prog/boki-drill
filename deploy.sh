#!/bin/sh
# ビルドして gh-pages ブランチに公開する（dist にはアプリ本体だけが入る）
set -e
npm run build
D=$(mktemp -d)
cp -R dist/. "$D" && touch "$D/.nojekyll"
cd "$D"
git init -q -b gh-pages
git add -A
git -c user.name=sho0330mr07-prog -c user.email=344175009+sho0330mr07-prog@users.noreply.github.com commit -q -m deploy
git push -q -f https://github.com/sho0330mr07-prog/boki-drill.git gh-pages
rm -rf "$D"
echo "公開しました: https://sho0330mr07-prog.github.io/boki-drill/"
