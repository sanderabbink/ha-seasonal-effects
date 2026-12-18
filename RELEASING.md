# Releasing

Versions come from the git tag; `manifest.json` in the repository is not bumped by hand. When a release
is published, the *Release* workflow writes the tag's version into `manifest.json`, builds
`seasonal_effects.zip` and attaches it to the release. The Marketplace installs that zip.

| Kind | Tag | GitHub |
|---|---|---|
| Beta | `v0.2.0b1`, `v0.2.0b2`, ... | tick **Set as a pre-release** |
| Release candidate | `v0.2.0rc1` | tick **Set as a pre-release** |
| Normal release | `v0.2.0` | leave **Set as a pre-release** off |

Users only see betas and release candidates when they turn on *Show beta versions* for this repository.

## Steps

1. Make sure the *Validate* workflow is green on `main`.
2. Create the release:

   ```bash
   gh release create v0.2.0b1 --prerelease --generate-notes --title "0.2.0b1"
   ```

   or, for a normal release:

   ```bash
   gh release create v0.2.0 --generate-notes --title "0.2.0"
   ```

3. Check that the *Release* workflow attached `seasonal_effects.zip`. If it failed (for example a beta
   tag without the pre-release tick), delete the release and its tag and create it again:

   ```bash
   gh release delete v0.2.0b1 --cleanup-tag --yes
   ```

## Trying a build locally

```bash
.github/scripts/build_release.sh v0.2.0b1 true dist
```
