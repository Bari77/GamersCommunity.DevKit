# Deployment workflow

`.github/workflows/docker-release.yml` builds and pushes the Docker images of a deployable repository (Gateway,
Platform, each game). It is reusable and names no repository: each one calls it from its own `.github/workflows/cd.yml`
with the list of its images. The server side (Traefik, Compose files, env files) is in
`GamersCommunity.Local/deploy/README.md`.

## Tags

| Tag pushed      | APP_ENV   | Images pushed                                                    |
| --------------- | --------- | ---------------------------------------------------------------- |
| `staging/x.y.z` | `staging` | `<REGISTRY>/gamerscommunity/<name>:x.y.z-staging` and `:staging` |
| `release/x.y.z` | `prod`    | `<REGISTRY>/gamerscommunity/<name>:x.y.z` and `:latest`          |

`workflow_dispatch` takes the same two values (environment, version) for a rebuild without a new tag.

Every image is built for its environment: a front copies `src/environments/environment.<APP_ENV>.ts` over
`environment.ts`, because the API URL is part of its build. The staging build therefore never takes the `x.y.z` tag.

## A repository's cd.yml

```yaml
jobs:
    docker:
        uses: GamersCommunity-Dev/DevKit/.github/workflows/docker-release.yml@main
        with:
            registry: ${{ vars.REGISTRY }}
            environment: ${{ inputs.environment }}
            version: ${{ inputs.version }}
            images: >-
                [{"name": "mygame-consumer", "dockerfile": "Dockerfile"},
                 {"name": "mygame-front", "dockerfile": "MyGame.Front/Dockerfile", "context": "MyGame.Front"}]
        secrets: inherit
```

The full file, with its triggers and permissions, comes with the game template; `gc-create-game` renames it.
The repository needs the variable `REGISTRY` and the secrets `REGISTRY_USERNAME` and `REGISTRY_PASSWORD`.
`PACKAGES_READ_TOKEN` is optional: without it the workflow reads GitHub Packages with the run's own token.

## Build secrets

The Dockerfiles read GitHub Packages (Core on NuGet, `@gamerscommunity-dev/*` on npm) through the BuildKit secret `github_token`,
so the token never lands in an image layer:

```sh
docker build --secret id=github_token,env=GITHUB_TOKEN -t gamerscommunity/gateway .
```
