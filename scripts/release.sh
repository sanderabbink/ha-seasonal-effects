#!/usr/bin/env bash
# Make a release: scripts/release.sh 0.2.0b1   (beta, published as a pre-release)
#                 scripts/release.sh 0.2.0     (normal release)
# Sets the version in manifest.json, commits and pushes it to main, then creates the tag and the
# GitHub release. The Release workflow then attaches the zip that the Marketplace installs.
set -euo pipefail

version="${1:?usage: scripts/release.sh <version, e.g. 0.2.0b1 or 0.2.0>}"
version="${version#v}"
if [[ ! "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+((a|b|rc)[0-9]+)?$ ]]; then
  echo "'$version' is not a version like 1.2.3, 1.2.3b1 or 1.2.3rc1." >&2
  exit 1
fi
prerelease=()
[[ "$version" =~ (a|b|rc)[0-9]+$ ]] && prerelease=(--prerelease)

cd "$(dirname "$0")/.."
manifest=custom_components/seasonal_effects/manifest.json
[[ "$(git branch --show-current)" == main ]] || { echo "Switch to main first." >&2; exit 1; }
[[ -z "$(git status --porcelain)" ]] || { echo "Commit or stash your changes first." >&2; exit 1; }
git pull --ff-only -q
if git rev-parse -q --verify "refs/tags/v$version" >/dev/null || gh release view "v$version" >/dev/null 2>&1; then
  echo "v$version already exists." >&2
  exit 1
fi

jq --arg v "$version" '.version = $v' "$manifest" > "$manifest.tmp" && mv "$manifest.tmp" "$manifest"
if ! git diff --quiet -- "$manifest"; then
  git add "$manifest"
  git commit -q -m "Release $version"
  git push -q
fi
# (The odd expansion keeps macOS's bash 3.2 happy with an empty array.)
gh release create "v$version" ${prerelease[@]+"${prerelease[@]}"} --target "$(git rev-parse HEAD)" \
  --title "$version" --generate-notes
echo "Released v$version${prerelease[*]:+ (pre-release)}"
