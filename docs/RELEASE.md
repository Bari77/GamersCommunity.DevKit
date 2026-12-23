# DevKit publishing (tags → Release + npm + image)

## Versioning: lockstep

Every `@gamerscommunity-dev/gc-*` package shares one version, driven by the tag. A `vX.Y.Z` tag publishes all
seven packages at `X.Y.Z`, even the ones whose content did not change — same model as `@angular/*`.
From **1.0.0** onward the lockstep version follows **SemVer** (see table below). Pick the bump from
the **most severe** change in the release (one breaking API change ⇒ major for the whole lockstep).

| Change kind                                | Bump                     | Tag example         |
| ------------------------------------------ | ------------------------ | ------------------- |
| Fix only (no API / contract change)        | **patch** (`Z`)          | `v1.0.6` → `v1.0.7` |
| Backward-compatible feature / additive API | **minor** (`Y`, `Z=0`)   | `v1.0.6` → `v1.1.0` |
| Breaking / non-backward-compatible         | **major** (`X`, `Y=Z=0`) | `v1.1.0` → `v2.0.0` |

Agents and humans must not bump patch for additive features (e.g. new `BaseService` helpers ⇒ **minor**).
Removing protected helpers subclasses rely on (e.g. drop `postJson`) ⇒ **major**.

`BaseService` convention: structured HTTP → model + `fromDto`; scalars → `postBool` / `postNumber` / `postString`; no generic JSON escape hatch (see ENGINEERING_STANDARDS §5.8).

Consequences:

- **Consumers must pin every `@gamerscommunity-dev/*` dependency to the same version.** Mixing
  `gc-ui@1.0.0` with `gc-theme@1.2.0` is not a supported combination, even when it happens to work.
- The `version` field in each `packages/*/package.json` is kept in sync with the last published tag.
  The workflow overwrites it at publish time, so it is documentation rather than the source of truth.
- Cross-package deps (`gc-msw` → `gc-sdk`) stay `"*"` in source; the workflow pins them to the tag.

There is no per-package release. If only `gc-ui` changed, still cut a full tag.

## Principle

Pushing a `vX.Y.Z` tag runs `.github/workflows/release.yml`:

1. Pin package versions from the tag, then `npm install` (workspace packages keep `"@gamerscommunity-dev/gc-sdk": "*"` in source; the workflow rewrites that to `X.Y.Z` before publish)
2. Publish npm packages to **GitHub Packages**
    - `@gamerscommunity-dev/gc-sdk`
    - `@gamerscommunity-dev/gc-msw`
    - `@gamerscommunity-dev/gc-playground`
    - `@gamerscommunity-dev/gc-ui`
    - `@gamerscommunity-dev/gc-widgets`
    - `@gamerscommunity-dev/gc-theme`
    - `@gamerscommunity-dev/gc-create-game` (clones `GamersCommunity.Games.Template` at runtime — no template bundled in the package)
3. Build & push image **`ghcr.io/gamerscommunity-dev/gc-devgateway:X.Y.Z`**
4. Create a **GitHub Release**

> npm scope = GitHub owner (`GamersCommunity-Dev`), in lower case. Hence `@gamerscommunity-dev/gc-*`.  
> If you later create a `gamerscommunity` organization, the scope can be renamed.

## Release notes

`CHANGELOG.json` at the repository root holds one entry per version, newest first. It is the single
source for both the GitHub Release body and the **Versions** page of the documentation site, so add
the entry for the version **before** pushing its tag:

```json
{
    "version": "1.0.0",
    "date": "2026-09-23",
    "summary": "One sentence on what the version is about.",
    "changes": [{ "package": "gc-ui", "kind": "fixed", "text": "What a consumer will notice." }]
}
```

`package` names the affected part (`gc-ui`, `gc-widgets`, `gc-theme`, `gc-workspace-editor`, `docs`,
`devkit`) and `kind` is `added`, `changed` or `fixed`. A tag without an entry still releases, with a
placeholder body.

## Publish

```bash
git tag v1.0.0
git push origin v1.0.0
```

**Recommended order**: publish a **Core** tag first (NuGet `GamersCommunity.Core`) before DevKit, because the DevGateway image restores that package. Keep `GamersCommunity.Games.Template` `main` usable before publishing a create-game that clones it.

## Consume (game teams)

### npm

Front `.npmrc`:

```
@gamerscommunity-dev:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

```powershell
$env:NODE_AUTH_TOKEN = "ghp_xxx"   # PAT read:packages
npm install
```

```json
{
    "dependencies": {
        "@gamerscommunity-dev/gc-sdk": "1.0.0",
        "@gamerscommunity-dev/gc-msw": "1.0.0",
        "@gamerscommunity-dev/gc-playground": "1.0.0"
    }
}
```

Pin exact versions, and keep them identical across every `@gamerscommunity-dev/*` entry — see the lockstep
section above.

### Create a game

`npx` reads the **user** `.npmrc` (or the cwd one), not a game Front `.npmrc`:

```
@gamerscommunity-dev:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

```bash
npx @gamerscommunity-dev/gc-create-game YourGame
# clones GamersCommunity-Dev/Games.Template (main), renames Template → YourGame
# existing empty GitHub clone (`.git` + stub README) is reused
```

### DevGateway (game-full)

```yaml
devgateway:
    image: ghcr.io/gamerscommunity-dev/gc-devgateway:latest
    # or pin: ghcr.io/gamerscommunity-dev/gc-devgateway:1.0.0 / DEVGATEWAY_VERSION=1.0.0
```

```powershell
echo $env:GITHUB_TOKEN | docker login ghcr.io -u USER --password-stdin
```

### Game team layout

```text
npx @gamerscommunity-dev/gc-create-game YourGame
(+ GitHub Packages / GHCR auth)
# no Core, no prod Gateway, no shell Front
```

Platform leads keep Core / Front / Gateway / Local.
