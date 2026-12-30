#!/bin/sh
# Mirrors Firebase's sign-in helper pages into public/__/auth/, so sign-in
# redirects return to stc.lindjo.no itself (Safari and every iOS browser hide
# a redirect result kept on firebaseapp.com). Firebase pushes fixes to these
# files: re-run this now and then and commit the diff.
# https://firebase.google.com/docs/auth/web/redirect-best-practices (option 4)
set -eu
src=https://shop-titans-companion.firebaseapp.com/__/auth
dest="$(dirname "$0")/../public/__/auth"
mkdir -p "$dest"
# GitHub Pages serves /__/auth/handler from handler.html, as text/html.
for page in handler iframe links; do
  curl -fsS -o "$dest/$page.html" "$src/$page"
  curl -fsS -o "$dest/$page.js" "$src/$page.js"
done
curl -fsS -o "$dest/experiments.js" "$src/experiments.js"
