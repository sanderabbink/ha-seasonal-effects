#!/usr/bin/env bash
# Build the release zip for a tag.
#   build_release.sh <tag> <prerelease: true|false> [output dir]
# The version comes from the tag (v0.2.0, v0.2.0b1, v0.2.0rc1, ...) and is written into manifest.json
# inside the zip, so the repository itself never needs a version bump. A beta or release candidate
# must be published as a GitHub pre-release, a normal version as a normal release.
set -euo pipefail

tag="${1:?tag missing}"
prerelease="${2:?prerelease flag missing}"
out="${3:-dist}"
version="${tag#v}"

if [[ ! "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+((a|b|rc)[0-9]+)?$ ]]; then
  echo "Tag '$tag' is not a version like v1.2.3, v1.2.3b1 or v1.2.3rc1." >&2
  exit 1
fi
if [[ "$version" =~ (a|b|rc)[0-9]+$ ]]; then is_beta=true; else is_beta=false; fi
if [[ "$is_beta" != "$prerelease" ]]; then
  if [[ "$is_beta" == true ]]; then
    echo "Tag '$tag' is a beta: publish it as a pre-release." >&2
  else
    echo "Tag '$tag' is a normal version: do not publish it as a pre-release." >&2
  fi
  exit 1
fi

root="$(cd "$(dirname "$0")/../.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cp -R "$root/custom_components/seasonal_effects/." "$work/"
find "$work" -name __pycache__ -prune -exec rm -rf {} +
jq --arg v "$version" '.version = $v' "$root/custom_components/seasonal_effects/manifest.json" > "$work/manifest.json"

mkdir -p "$out"
out="$(cd "$out" && pwd)"
rm -f "$out/seasonal_effects.zip"
(cd "$work" && zip -qr "$out/seasonal_effects.zip" .)
echo "Built $out/seasonal_effects.zip for version $version (beta: $is_beta)"
