# Dependency updates (Renovate)

One self-hosted Renovate run, in [`.github/workflows/renovate.yml`](../.github/workflows/renovate.yml),
updates every GamersCommunity repository. Each repository has a `renovate.json` that extends the shared
preset [`.github/renovate/default.json`](../.github/renovate/default.json); the discovery of the repositories
and the GitHub Packages credentials are in [`.github/renovate/config.js`](../.github/renovate/config.js).

## What each repository receives

| PR                                                                                             | When                                 | Merge                                          |
| ---------------------------------------------------------------------------------------------- | ------------------------------------ | ---------------------------------------------- |
| **Bump external dependencies** (minor and patch, one PR)                                       | Monday early morning (Europe/Paris)  | Automatic (GitHub auto-merge) once CI is green |
| **Bump external dependencies (major)** (one PR)                                                | Monday early morning (Europe/Paris)  | By hand                                        |
| **Bump Angular** (`@angular/*`)                                                                | Monday early morning (Europe/Paris)  | By hand, in every front together               |
| **Bump GamersCommunity packages** (`GamersCommunity.*` NuGet, `@gamerscommunity-dev/gc-*` npm) | Right after a Core or DevKit release | Automatic (GitHub auto-merge) once CI is green |

Angular is never merged automatically: the shell and the games share one copy of it at runtime, so a game whose
version differs from the shell's renders an empty page. Merge its PRs in Platform and in every game, then deploy them together.

At most five Renovate PRs are open per repository. An open PR is only rebased when it
has conflicts, so CI does not run again on every push to `main`. There is no dependency dashboard issue.
A repository without CI (Local) has no check for GitHub to wait on, so its PRs stay open until merged by hand.

## Triggers

- `schedule`: Monday 04:00 UTC, for the weekly external PR.
- `workflow_run` on **Release** (DevKit tag): new `@gamerscommunity-dev/gc-*` versions.
- `repository_dispatch` `gamerscommunity-release`: sent by Core's release workflow after it publishes the NuGet packages.
- `workflow_dispatch`: run it by hand from the Actions tab.

## One-time setup

1. A classic personal access token with `repo`, `workflow` and `read:packages`, stored as the
   `RENOVATE_TOKEN` Actions secret in **DevKit** (runs Renovate) and **Core** (sends the dispatch).
   PRs opened with this token trigger CI, which a `GITHUB_TOKEN` would not.
2. In each consumer repository: _Settings → General → Allow auto-merge_, and a ruleset on `main` that
   requires the CI checks to pass (repository admins in the bypass list, so direct pushes still work).
   Without required checks GitHub has nothing to wait for and cannot auto-merge.

## Adding a repository

Commit a `renovate.json` to it. Renovate finds every `GamersCommunity.*` repository that has one, so there is no list to
maintain, and deleting a repository needs no clean-up here. A game created from the template already has the file.

```json
{
    "$schema": "https://docs.renovatebot.com/renovate-schema.json",
    "extends": ["local>GamersCommunity-Dev/DevKit//.github/renovate/default"]
}
```
