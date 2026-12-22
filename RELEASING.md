# Releasing

The Marketplace installs `seasonal_effects.zip` from the release (`zip_release` in `hacs.json`), so
GitHub counts the downloads per version. The version in
`custom_components/seasonal_effects/manifest.json` must match the tag. `scripts/release.sh` takes care
of that.

| Kind | Command | GitHub |
|---|---|---|
| Beta | `scripts/release.sh 0.2.0b1` | pre-release |
| Release candidate | `scripts/release.sh 0.2.0rc1` | pre-release |
| Normal release | `scripts/release.sh 0.2.0` | normal release |

Users only see betas and release candidates when they turn on *Show beta versions* for this repository.
Without that, they get the latest normal release; while there is none, they get `main`.

## Steps

1. Make sure the *Validate* workflow is green on `main` and you are on an up-to-date, clean `main`.
2. Run the script. It sets the version in `manifest.json`, commits and pushes that, and creates the tag
   and the GitHub release (a pre-release for a beta or release candidate).
3. The *Release* workflow then checks that the tag matches `manifest.json` and the pre-release flag,
   and attaches `seasonal_effects.zip`. Without that zip the Marketplace can't install the release, so
   check that the workflow succeeded. If it fails, delete the release
   and its tag (`gh release delete v0.2.0b1 --cleanup-tag --yes`), fix the cause and run the script
   again with the same version.
