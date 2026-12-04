# Releasing Resume Tailor

The release workflow builds macOS arm64, Windows x64, and Linux x64 installers. It signs updater payloads, uploads the installers, then automatically creates one complete `latest.json`. A GitHub release is ready for in-app updates only after the final manifest job succeeds.

## Signing setup

The application embeds a dedicated Resume Tailor updater public key in `src-tauri/tauri.conf.json`. The matching private key is configured in this repository's `TAURI_SIGNING_PRIVATE_KEY` Actions secret. Set `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` only if the key has a password.

The local key is stored outside Git at `~/.tauri/resume-tailor/updater.key`, with a local `.backup` copy. Keep a separate secure backup before relying on the updater for distribution. Losing the matching private key can require users to install a new build manually. Never generate a replacement key for an existing updater population without planning that migration.

Updater signatures authenticate downloaded updates. macOS bundles use ad-hoc signing and are not Developer ID signed or notarized. Windows installers are not Authenticode signed.

For local production bundles:

```sh
TAURI_SIGNING_PRIVATE_KEY="$HOME/.tauri/resume-tailor/updater.key" \
TAURI_SIGNING_PRIVATE_KEY_PASSWORD="" python3 build.py
```

For preparation without a full build:

```sh
python3 build.py --prepare-only
```

## Prepare a release

1. Review the exact source commit on `main`, working-tree changes, the previous release, and user-facing release notes. Resolve unpublished work without discarding or silently including unrelated changes.
2. Choose an unused stable version. Keep `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, and the root package in `src-tauri/Cargo.lock` consistent. Tauri reads its version from `package.json`. Both `1.4.0` and `v1.4.0` tag conventions are accepted; prereleases do not publish to the stable feed.
3. Run `npm ci`, `npm test`, `npm run build`, `python3 build.py --prepare-only`, `cargo check --manifest-path src-tauri/Cargo.toml --locked`, and `git diff --check`.
4. Review the resulting version diff and release notes. Get any publication decision still missing from the user's release request before pushing/tagging/publishing.

Use the `Vivek-Raman` credential explicitly for local GitHub CLI operations. Do not switch the global active account or print the token:

```sh
RESUME_GH_TOKEN=$(GH_TOKEN="${RESUME_GH_TOKEN:-}" gh auth token --user Vivek-Raman)
GH_TOKEN="$RESUME_GH_TOKEN" gh api user --jq .login
GH_TOKEN="$RESUME_GH_TOKEN" gh secret list --repo Vivek-Raman/Resume-Tailor
```

After the release commit is pushed, publish reviewed notes targeting that exact commit. Replace the example values:

```sh
GH_TOKEN="$RESUME_GH_TOKEN" gh release create v1.4.0 \
  --repo Vivek-Raman/Resume-Tailor --target RELEASE_COMMIT \
  --title 'Resume Tailor 1.4.0' --notes-file /absolute/path/to/release-notes.md
```

Creating the release triggers `.github/workflows/release.yml`. The jobs verify versions/signing, test the app, build the three native targets in parallel, and upload a combined manifest after all builds succeed. GitHub Actions uses its repository-scoped token; it does not use your local personal credential.

## Verify completion and recovery

Check that every workflow job succeeded, all expected installers and signatures exist on that release, and `https://github.com/Vivek-Raman/Resume-Tailor/releases/latest/download/latest.json` resolves to the intended version. Validate each URL in its three platform entries. Creating the release alone does not prove completion.

A newly published release can briefly produce update-check errors before its builds finish. Manual checks display an error and allow retry; background checks retry quietly. If a build fails, the final manifest job does not run. Rerun transient build failures on the same tag. Fixes to source require a new version and release; never force-move a published tag or combine payloads from different versions. A defective published update should be superseded by a higher corrective version.

All builds must use the same updater key. The macOS archive is renamed after signing to include its version and architecture; renaming leaves the signed bytes unchanged. The manifest generator requires matching payload and signature assets for all three targets and rejects incomplete inputs.

## Native upgrade acceptance

Old releases without updater support require one manual installation of the first updater-enabled release. Before calling the rollout verified, test signed A-to-B upgrades with the same identifier/key and disposable user data:

- macOS arm64: launch the downloaded build, install the next update, restart without repeating quarantine removal, check the displayed version and preserved settings/chats/documents, then compile a resume.
- Windows x64: verify installation blocks during AI work/compilation, waits for saves, closes the app, relaunches the new version, and can replace/run Tectonic.
- Linux x64 AppImage: verify a writable installation updates and relaunches, and an unwritable installation reports a recoverable error. DEB/RPM installs use external package/install procedures.

Mocked tests and a signed local build do not replace these installed-upgrade checks.
