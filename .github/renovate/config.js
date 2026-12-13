// Global configuration of the self-hosted Renovate run (.github/workflows/renovate.yml).
// Per-repository behaviour lives in the shared preset next to this file (default.json).
const token = process.env.RENOVATE_TOKEN;

module.exports = {
    platform: "github",
    onboarding: false,
    requireConfig: "required",
    repositories: [
        "Bari77/GamersCommunity.Core",
        "Bari77/GamersCommunity.DevKit",
        "Bari77/GamersCommunity.Gateway",
        "Bari77/GamersCommunity.Platform",
        "Bari77/GamersCommunity.Local",
        "Bari77/GamersCommunity.Games.Template",
        "Bari77/GamersCommunity.Games.WorldOfWarcraft",
        "Bari77/GamersCommunity.Games.LeagueOfLegends",
    ],
    // GitHub Packages needs a token even to read: @bari77/gc-* (npm) and GamersCommunity.* (NuGet).
    hostRules: [
        { hostType: "npm", matchHost: "npm.pkg.github.com", token },
        { hostType: "nuget", matchHost: "nuget.pkg.github.com", username: "Bari77", password: token },
    ],
};
