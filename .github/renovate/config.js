// Global configuration of the self-hosted Renovate run (.github/workflows/renovate.yml).
// Per-repository behaviour lives in the shared preset next to this file (default.json).
const token = process.env.RENOVATE_TOKEN;

module.exports = {
    platform: "github",
    onboarding: false,
    requireConfig: "required",
    // No list to maintain: a repository is updated as soon as it has a renovate.json, as every game created from the template.
    autodiscover: true,
    autodiscoverFilter: ["GamersCommunity-Dev/*"],
    // GitHub Packages needs a token even to read: @gamerscommunity-dev/gc-* (npm) and GamersCommunity.* (NuGet).
    hostRules: [
        { hostType: "npm", matchHost: "npm.pkg.github.com", token },
        { hostType: "nuget", matchHost: "nuget.pkg.github.com", username: "Bari77", password: token },
    ],
};
