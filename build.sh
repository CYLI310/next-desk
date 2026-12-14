#!/bin/sh
# Puts the files GitHub Pages serves into _site. No server goes with them.
set -e
cd "$(dirname "$0")"
rm -rf _site && mkdir _site
cp -R public/. _site/ && cp -R shared _site/shared
