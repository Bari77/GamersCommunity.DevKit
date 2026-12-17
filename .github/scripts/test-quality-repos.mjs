// Plans the test quality run: every repository it covers goes to the plan, the ones to measure again to stdout, as the
// JSON matrix of the workflow. A backend that has not changed since its last measure keeps its result.
// No list to maintain: a repository is covered as soon as one of its test projects has a stryker-config.json,
// which a game created from the template has from the start.
// MEASURE_ALL=true measures everything again.
// Usage: node test-quality-repos.mjs <previous scores.json> <plan.json to write>
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const { GITHUB_REPOSITORY_OWNER: owner, GH_TOKEN: token, GITHUB_API_URL: api = "https://api.github.com" } = process.env;
const PREFIX = "GamersCommunity.";
const CONFIG = /^([^/]+)\/stryker-config\.json$/;

// What the score of a backend does not depend on.
const UNRELATED = /^(docs|\.github|\.githooks|\.claude|\.cursor|\.vscode|[^/]+\.Front)\/|\.md$/;

const [previousFile, planFile] = process.argv.slice(2);
const previous = existsSync(previousFile) ? JSON.parse(readFileSync(previousFile, "utf8")) : {};
const plan = [];
for (const repository of await listRepositories()) {
    const { tree } = await get(`/repos/${owner}/${repository.name}/git/trees/${repository.default_branch}?recursive=1`);
    const tests = tree.map((file) => CONFIG.exec(file.path)?.[1]).find(Boolean);
    if (!tests) continue;

    const repo = repository.name.slice(PREFIX.length);
    const fingerprint = fingerprintOf(tree);
    const changed = process.env.MEASURE_ALL === "true" || previous[repo]?.fingerprint !== fingerprint;
    plan.push({ repo, tests, fingerprint, changed, previous: previous[repo] });
}

if (plan.length === 0) throw new Error("No repository to measure");
writeFileSync(planFile, JSON.stringify(plan));
const include = plan.filter(({ changed }) => changed).map(({ repo, tests }) => ({ repo, tests }));
console.log(JSON.stringify({ include }));

/** Same value as long as no file of the backend changes. Git already holds the hash of each one. */
function fingerprintOf(tree) {
    const files = tree.filter(({ type, path }) => type === "blob" && !UNRELATED.test(path));
    const hash = createHash("sha256");
    for (const { path, sha } of files) hash.update(`${sha} ${path}\n`);
    return hash.digest("hex");
}

async function listRepositories() {
    const found = [];
    for (let page = 1; ; page++) {
        const repositories = await get(`/users/${owner}/repos?per_page=100&sort=full_name&page=${page}`);
        found.push(...repositories.filter(({ name, archived }) => name.startsWith(PREFIX) && !archived));
        if (repositories.length < 100) return found;
    }
}

async function get(path) {
    const response = await fetch(api + path, {
        headers: { Accept: "application/vnd.github+json", ...(token && { Authorization: `Bearer ${token}` }) },
    });
    if (!response.ok) throw new Error(`${response.status} ${path}`);
    return response.json();
}
