# DevKit architecture

## Role

Shared foundations so a game team can develop **Front + Back** without cloning the platform (sibling Core, prod Gateway, Shell).

## Modes

| Mode          | Repos             | Runtime                                                  |
| ------------- | ----------------- | -------------------------------------------------------- |
| **UI-only**   | Game only         | MSW (`@gamerscommunity-dev/gc-msw`)                      |
| **Game-full** | Game only         | Compose: Rabbit + SQL + consumer + `gc-devgateway` image |
| **Platform**  | Shell + Local + … | Real federation / auth integration                       |

## Packages

| Artefact                                                   | Registry                                                                    |
| ---------------------------------------------------------- | --------------------------------------------------------------------------- |
| `@gamerscommunity-dev/gc-sdk` / `gc-msw` / `gc-playground` | GitHub Packages (npm)                                                       |
| `@gamerscommunity-dev/gc-create-game`                      | GitHub Packages (npm) — clones `GamersCommunity.Games.Template` and renames |
| `@gamerscommunity-dev/gc-lint`                             | GitHub Packages (npm) — shared ESLint + Prettier rules for every Front      |
| `GamersCommunity.Core*`                                    | GitHub Packages (NuGet) — Core repo                                         |
| `ghcr.io/gamerscommunity-dev/gc-devgateway`                | GHCR                                                                        |

Publishing: push a `v*` tag → see [RELEASE.md](./RELEASE.md).

## Lint (`@gamerscommunity-dev/gc-lint`)

Each Front consumes the same rules (devDependencies `@gamerscommunity-dev/gc-lint`, `eslint`, `prettier`):

```js
// eslint.config.mjs
import { gcAngular } from "@gamerscommunity-dev/gc-lint";

export default gcAngular({ prefix: "wow", remote: true });
```

`.prettierrc` contains `"@gamerscommunity-dev/gc-lint/prettier"`; `.prettierignore` is copied from `packages/lint/templates/`.
Scripts: `npm run lint` (`prettier --check . && eslint .`) and `npm run lint:fix`.

Custom `gc/*` rules: `one-type-per-file`, `filename-kebab-case`, `private-state-signals` (stores / services keep
writable signals `private readonly $x`), `no-provided-in-root` (game remotes). C# conventions live in
AgentKit `lint/.editorconfig` (checked by `dotnet format --verify-no-changes`).

Federation (no iframes): [FEDERATION.md](./FEDERATION.md).

## Scaffold flow

`gc-create-game` shallow-clones `https://github.com/GamersCommunity-Dev/Games.Template.git` (`main`), strips `.git`, then rewrites identity (`Template` → game Pascal, `template` → id/kebab/camel, ports, queue, compose name, CSS prefix). Runtime no longer depends on `templates/game` inside DevKit.

## DevGateway flow

```
Front → HTTP /api/{ms}/… → DevGateway (fake Caller) → RabbitMQ → game Consumer
```

Same URL contract as the prod Gateway; OIDC auth is disabled.

## Game remote kernel (`@gamerscommunity-dev/gc-sdk`)

Shared Angular pieces for every game remote (do not copy LoL/WoW twins):

- `BaseService`, `PromiseUtils`, `ResourceUtils`
- `PlatformSessionService`, `PlatformGamesService`
- `GameMembershipStore` + `provideGameRemoteKernel(...)`
- Player media data layer: `PlayerMediaService` / `PlayerMediaStore` / `PlayerMediaStores`

Wire once in the remote `app.config.ts` **and** on the exported federation routes
(`worldOfWarcraftRoutes` / `leagueOfLegendsRoutes` / …): the Platform shell only loads those
routes — it never runs the remote `bootstrap` / `app.config`, so `GC_ENVIRONMENT` would otherwise
be missing under federation.

```ts
import { provideGameRemoteKernel } from "@gamerscommunity-dev/gc-sdk";
import { MY_GAME_ID, MY_GAME_URL } from "@core/constants/game.constants";
import { PlayersService } from "@features/players/services/players.service";
import { environment } from "../environments/environment";

providers: [
    provideGameRemoteKernel({
        environment: {
            apiUrl: environment.apiUrl,
            assetsBaseUrl: environment.assetsBaseUrl,
        },
        membership: {
            gameId: MY_GAME_ID,
            gameUrl: MY_GAME_URL,
            apiSegment: "mygame", // Gateway path, e.g. leagueoflegends
        },
        playerSheetApi: PlayersService,
    }),
];
```

Put the same `provideGameRemoteKernel(...)` on a parent route of the exported `*Routes` array
(`path: ""`, `providers: […]`, `children: […]`) so every remote page inherits it.

**Federation:** do **not** use `providedIn: "root"` for game or SDK services that need the kernel.
Register game services on that same route `providers` array. `provideGameRemoteKernel` registers
the SDK ones (`PlatformSessionService`, `GameMembershipStore`, `PlayerMediaService`, …) **and**
the `playerSheetApi` class (so `GAME_PLAYER_SHEET_API` / `useExisting` resolves even when a
playground `App` injects membership at root). Listing `PlayersService` again on the route array is
harmless. `PlayersService` must expose `resolve(platformUserPublicId)` and
`load({ platformUserId, platformUserPublicId })`. Keep `node_modules/@gamerscommunity-dev/gc-sdk/src/**/*.ts` in
`tsconfig.app.json` `include` so Angular compiles the source package. Add `@gamerscommunity-dev/gc-sdk` to the
Native Federation `skip` list (same reason as `gc-widgets`: raw TypeScript + Angular DI must not go
through the federation package bundler).

## Media + entity wall (`@gamerscommunity-dev/gc-widgets`)

- `gc-player-media-admin` / `gc-player-media-manager` — pass i18n via `[labels]`; provide `PlayerMediaStores` on the player sheet.
- `gc-entity-wall` — queue + feed shell; project composer with `gcEntityWallComposer`, edit/extras via `ng-template gcEntityWallEdit` / `gcEntityWallExtras`.

## Shared game screens

What every game shows the same way lives here; a game extends it with its own domain, texts (`$localize` in the game) and colors.

- `gc-player-sheet` (`gc-widgets`): hero, pages, layout editing and saving of a player sheet. The game passes its service as `api`, its widget catalog, and its widgets in an `ng-template [gcPlayerSheetWidgets]`. Colors: `--gc-player-hero-glow`, `--gc-widget-accent`, `--gc-widget-editing-border` on the host of the page.
- `gc-player-hero` and `gc-presentation` (`gc-widgets`) can be used on their own.
- LFG chat (`gc-widgets`): extend `LfgAd`, `LfgAdsService`, `LfgRealtimeService` and `LfgChatStore`; `gc-lfg-chat` draws the result. The game says which groups can post, what a post carries, and the avatar and link of a sender.
- Search (`gc-sdk`): extend `ScopedSearchStore` with one `source()` per type of result; `SearchParamUtils` reads the numbers of the address. Styles of the page and frame of the cards: `@use "@gamerscommunity-dev/gc-theme/search"` in the stylesheet of the page. Filters and cards stay in the game.
- `gc-playground-context-bar` (`gc-playground/components`): breadcrumb and section links above the standalone game.

## Game team onboarding

1. `npx @gamerscommunity-dev/gc-create-game YourGame` (or clone an existing `GamersCommunity.Games.*`)
2. PAT `read:packages` → NuGet + npm + GHCR pull
3. `npm start` (mocks) or `compose up` + `npm run start:api`
4. Federation / OpenAPI contract → Shell team wires the remote
