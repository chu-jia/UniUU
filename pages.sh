#!/bin/sh
# Copy the committed content of public/ to the gh-pages branch, which GitHub Pages serves
set -e
git fetch -q origin gh-pages
empty=$(git hash-object -w /dev/null)
version=$(git rev-parse --short HEAD | git hash-object -w --stdin)
tree=$( (git ls-tree HEAD:public; printf '100644 blob %s\t.nojekyll\n100644 blob %s\tversion.txt\n' "$empty" "$version") | git mktree)
git push origin "$(git commit-tree "$tree" -p FETCH_HEAD -m "Update the website"):refs/heads/gh-pages"
