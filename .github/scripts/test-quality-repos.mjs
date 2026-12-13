// Lists the repositories the test quality report covers, as the JSON matrix of its workflow, on stdout.
// No list to maintain: a repository is covered as soon as one of its test projects has a stryker-config.json,
// which a game created from the template has from the start.
const { GITHUB_REPOSITORY_OWNER: owner, GH_TOKEN: token, GITHUB_API_URL: api = "https://api.github.com" } = process.env;
const PREFIX = "GamersCommunity.";
const CONFIG = /^([^/]+)\/stryker-config\.json$/;

const include = [];
for (const repository of await listRepositories()) {
    const { tree } = await get(`/repos/${owner}/${repository.name}/git/trees/${repository.default_branch}?recursive=1`);
    const tests = tree.map((file) => CONFIG.exec(file.path)?.[1]).find(Boolean);
    if (tests) include.push({ repo: repository.name.slice(PREFIX.length), tests });
}

if (include.length === 0) throw new Error("No repository to measure");
console.log(JSON.stringify({ include }));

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
