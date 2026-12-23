# GamersCommunity.DevKit

Local kit for game teams: DevGateway, npm packages (`@gamerscommunity-dev/gc-*`), game scaffold CLI.

## Component gallery

**https://gamerscommunity-dev.github.io/DevKit/** — live demos, integration snippets and API tables
for `gc-ui`, `gc-theme` and `gc-widgets`. Deployed from `main` by
[`.github/workflows/docs.yml`](.github/workflows/docs.yml).

```bash
npm install
npm run docs         # serves the gallery on http://localhost:4300
```

`apps/docs/src/app/docs.config.ts` is the single source of truth: routes, sidebar, breadcrumb
labels, page headers and landing-page cards are all derived from the tree it declares, and the
version and peer ranges are read from the package manifests. Adding a page means one entry there
plus a component holding its prose.

## Create a new game

```bash
npx @gamerscommunity-dev/gc-create-game StarCraft
# → shallow-clones GamersCommunity-Dev/Games.Template (main),
#   renames Template → StarCraft, writes ./Games.StarCraft/
```

Works from the parent folder or from an already-cloned `Games.StarCraft` that only has `.git` + a stub README.

Requires `git` on PATH and a user `.npmrc` that points `@gamerscommunity-dev` at GitHub Packages (`NODE_AUTH_TOKEN` with `read:packages`). `npx` does not see a game Front `.npmrc`. The template repo itself is public-cloneable over HTTPS once published.

```
@gamerscommunity-dev:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

## Publishing

See [docs/RELEASE.md](docs/RELEASE.md) — **tag `vX.Y.Z` → Release + npm + GHCR image**.

Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

Test quality of the backends: summary of the latest [Test quality run](https://github.com/GamersCommunity-Dev/DevKit/actions/workflows/test-quality.yml), every Sunday. Only the backends that changed since their last measure run again.

## Developing DevKit (leads)

```bash
npm install
dotnet restore
dotnet run --project src/DevGateway
```

GitHub Packages authentication is required to restore `GamersCommunity.Core` (NuGet).

## Consuming packages from a game

No `file:` / sibling links. Use published versions:

```json
"@gamerscommunity-dev/gc-sdk": "1.0.0",
"@gamerscommunity-dev/gc-msw": "1.0.0",
"@gamerscommunity-dev/gc-playground": "1.0.0"
```

```yaml
image: ghcr.io/gamerscommunity-dev/gc-devgateway:1.0.0
# or :latest
```
