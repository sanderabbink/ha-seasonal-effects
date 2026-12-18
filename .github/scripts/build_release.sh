#!/usr/bin/env bash
# Build the release zip for a tag.
#   build_release.sh <tag> <prerelease: true|false> [output dir]
# Checks that the tag (v0.2.0, v0.2.0b1, v0.2.0rc1, ...) matches the version in manifest.json and that
# a beta or release candidate is a GitHub pre-release and a normal version is not. The Marketplace
# installs the source of the tag; the zip is only for people who install by hand.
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
manifest_version="$(jq -r .version "$root/custom_components/seasonal_effects/manifest.json")"
if [[ "$manifest_version" != "$version" ]]; then
  echo "Tag '$tag' does not match manifest.json version '$manifest_version'. Use scripts/release.sh." >&2
  exit 1
fi
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cp -R "$root/custom_components/seasonal_effects/." "$work/"
find "$work" -name __pycache__ -prune -exec rm -rf {} +

mkdir -p "$out"
out="$(cd "$out" && pwd)"
rm -f "$out/seasonal_effects.zip"
(cd "$work" && zip -qr "$out/seasonal_effects.zip" .)
echo "Built $out/seasonal_effects.zip for version $version (beta: $is_beta)"
