---
name: release-resume-tailor
description: Prepare, publish, and verify a Resume Tailor GitHub release when asked to release the app. Supports a prepared version or a requested version bump. Does not publish for ordinary version edits or release-planning requests.
---

# Release Resume Tailor

Release `Vivek-Raman/Resume-Tailor` from `main`, using reviewed user-facing notes and the signed GitHub Actions pipeline. Read [the release procedure](../../../docs/releasing.md) and `.github/workflows/release.yml` at the intended release base before acting. Creating or editing this skill does not authorize a release.

## GitHub account

Use the GitHub CLI with the `Vivek-Raman` token explicitly scoped to each invocation. Never change the global active account or print the token. Initialize the shell variable in each new shell session:

```sh
RESUME_GH_TOKEN=$(GH_TOKEN="${RESUME_GH_TOKEN:-}" gh auth token --user Vivek-Raman)
GH_TOKEN="$RESUME_GH_TOKEN" gh api user --jq .login
```

Require the returned login to be `Vivek-Raman`. Prefix every subsequent invocation with `GH_TOKEN="$RESUME_GH_TOKEN"` and pass `--repo Vivek-Raman/Resume-Tailor` where supported. Use explicit `repos/Vivek-Raman/Resume-Tailor/...` paths for API calls. Stop on credential failure rather than falling back to another identity. Git transport must also authenticate as this user; for HTTPS Git, scope GitHub's credential helper to this token, and for SSH verify that the configured identity belongs to `Vivek-Raman` before pushing.

## Preflight before confirmation

Complete read-only checks before asking for any missing decisions. Do not edit files, stash, switch branches, update branches, commit, push, tag, or publish during this pass.

- Inspect the checkout, current branch/upstream, working tree, Git remote, GitHub default branch, and the exact remote `main` commit. Compare local `main` with that commit without changing local state. A feature worktree's files are not automatically part of the release. Report dirty work, divergence, or pending feature commits and propose a resolution that preserves them.
- Read versions at the intended remote `main` base from `package.json`, both root versions in `package-lock.json`, `src-tauri/Cargo.toml`, the `resume-tailor` package entry in `src-tauri/Cargo.lock`, and `src-tauri/tauri.conf.json`. Tauri currently uses `"version": "../package.json"`. Require agreement and identify differences from the local checkout.
- Honor an exact version or bump already requested. If the base already contains a prepared version newer than the previous release and it is unused, offer that version without another bump. Otherwise present suitable major/minor candidates, or patch when requested. Accept stable `X.Y.Z` only; this pipeline rejects prereleases.
- Use `vX.Y.Z` for new tags unless the user specifies the existing unprefixed convention. Check both `vX.Y.Z` and `X.Y.Z` locally, remotely, and in GitHub Releases before treating that version as unused. Never overwrite, retag, or delete a published version.
- Find the nearest published stable release tag that is an ancestor of the release base. Existing older tags can lack a `v` prefix. Resolve the previous tag and release base to commits, then inspect their commit subjects, bodies, and net diff. Inspect individual diffs and PR descriptions where needed to understand behavior. If there is no previous release, treat it as the initial release.
- Check that the release base contains the updater workflow and its scripts, the expected public key and endpoint, and a configured `TAURI_SIGNING_PRIVATE_KEY` Actions secret. Check secret names only; GitHub does not reveal their values. A password secret is needed only for a password-protected key. Do not generate or rotate a key as routine release preparation.
- Draft release notes from the reviewed changes. Present all discovered blockers and choices together, including any proposed branch update, checkout, stash, source inclusion, or version change. Do not silently include unrelated working-tree edits or publish the old contents of `main` as if they contained feature-worktree changes.

## One combined publication decision

Present the repository, exact base commit on `main`, current/proposed version, chosen tag, preflight findings, release notes, and any required working-tree resolutions in one concise proposal. Ask only for decisions or publication authorization that the request/session has not already supplied. A prior instruction to bump a version authorizes that edit alone.

If the user already requested publication of the exact version, the source/scope are clear, and preflight finds no unresolved decisions, proceed without asking again. Otherwise one unambiguous reply can approve the version, publication, and all listed resolutions. Do not split these into repeated approval requests.

After authorization, apply only the agreed resolutions and recheck the base, version, tag availability, and working tree. Routine execution requires no further confirmation. Stop for a new blocker or a material change to the authorized source, version, or scope. Release from `main`; do not merge or stash unrelated feature work without authorization.

## Release notes

Write for Resume Tailor users deciding whether to update. Describe the visible behavior and impact, including the conditions of fixes. Combine related commits, account for reverts, and omit version-only commits or internal work without meaningful user effects. Do not paste a commit log or rely on generated PR-title lists.

Use a short overview and useful `Added`, `Improved`, or `Fixed` sections, omitting empty sections. Include breaking changes and required user actions only when supported by the reviewed code. For the first updater-enabled release, explain that older installations need one manual upgrade. Do not claim notarization, Windows code signing, new architectures, or installed A-to-B upgrade verification without evidence.

End with a comparison link using the actual previous tag and proposed new tag when a previous release exists. Save the reviewed Markdown outside the repository and recheck its scope against the final release commit before publication. A material scope change needs a revised publication decision.

## Prepare and publish

1. Work from the verified and authorized `main` base. If the chosen version is already prepared, leave it unchanged. Otherwise use `npm version "$RELEASE_VERSION" --no-git-tag-version` for npm files, update the Cargo package version, and refresh only its root lockfile entry. Leave dependency versions unchanged. Tauri inherits the npm version.
2. Run `npm ci`, `npm test`, `npm run build`, `python3 build.py --prepare-only`, `cargo check --manifest-path src-tauri/Cargo.toml --locked`, and `git diff --check`. If Cargo needs to refresh the root package entry after a bump, do that first and verify that dependency entries did not change. Resolve in-scope failures before publication.
3. Commit only release-version edits with `Release vX.Y.Z` when needed. If no version edits were needed, release the existing approved commit. Push `main` without forcing and confirm that remote `main` is the exact intended release commit. Recheck tag/release availability immediately before creation.
4. Set `RELEASE_VERSION`, `RELEASE_TAG`, `RELEASE_COMMIT`, and `RELEASE_NOTES_FILE` to the reviewed values. Publish once, targeting the exact pushed commit:

   ```sh
   GH_TOKEN="$RESUME_GH_TOKEN" gh release create "$RELEASE_TAG" \
     --repo Vivek-Raman/Resume-Tailor --target "$RELEASE_COMMIT" \
     --title "Resume Tailor $RELEASE_VERSION" --notes-file "$RELEASE_NOTES_FILE"
   ```

   Do not use `--generate-notes`. If creation times out, inspect the tag and release before retrying. Do not duplicate or replace a release when the result is uncertain.

## Verify the automatic pipeline

Release creation triggers `.github/workflows/release.yml`. Its `verify` job checks versions/signing and runs tests/build checks. Native `build` jobs produce macOS arm64, Windows x64, and Linux x64 bundles. The automatic `publish` job runs after every build succeeds and uploads one combined `latest.json`; maintainers do not start it manually.

1. Find the `release`-event workflow run for the exact tag and release commit. Follow it to completion, keeping the token prefix on every CLI call, for example:

   ```sh
   GH_TOKEN="$RESUME_GH_TOKEN" gh run watch "$RELEASE_RUN_ID" \
     --repo Vivek-Raman/Resume-Tailor --exit-status
   ```

2. Require every workflow job to succeed and verify that the release is published and stable. Inspect the actual uploaded assets, including ordinary installers and nonempty updater payload/signature pairs. Download `latest.json` and signatures to a temporary directory. Reuse `scripts/create-update-manifest.mjs` with the release API metadata to validate expected assets; compare the result with the uploaded manifest.
3. Require the manifest version to match the selected version and the three platform keys to be `darwin-aarch64`, `windows-x86_64`, and `linux-x86_64`. Payloads are the versioned `.app.tar.gz`, NSIS `-setup.exe`, and `.AppImage`, respectively. Signatures contain the corresponding `.sig` contents. Check that each download URL resolves to that release's nonempty asset.
4. Check the public configured endpoint, `https://github.com/Vivek-Raman/Resume-Tailor/releases/latest/download/latest.json`. If publishing a new latest release, it must serve this version. If this is intentionally an older maintenance release, report which release the stable endpoint serves rather than changing the latest designation without authorization.
5. Report the release URL, workflow run URL, final version/commit, and any unverified native upgrade checks. A signed CI build does not prove installed A-to-B updates. The detailed native checks are in `docs/releasing.md`.

A brief missing-manifest window while builds run is accepted. Do not declare success from release creation alone or describe it as finished while the manifest job is pending.

## Failure and recovery

For a failed run, inspect the failed job logs and distinguish infrastructure failure from source failure. Rerun transient failed jobs on the same release, then verify the full outcome again. Keep the required token prefix on `gh run view`, `gh run rerun`, release inspection, and asset downloads.

A source fix on a newer commit does not change an existing release tag. Diagnose and prepare an in-scope fix, but obtain any missing authorization for a new corrective version/source before publishing it. Never force-move a tag, disable signature verification, rotate the updater key to bypass signing errors, or mix payloads from different versions. Stop and report a persistent blocker after a bounded retry rather than repeatedly publishing or rerunning unchanged failures.
