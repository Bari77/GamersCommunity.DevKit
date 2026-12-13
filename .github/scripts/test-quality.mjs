// Turns the Stryker JSON reports of every repository into one Markdown report, on stdout.
// Repositories that were not measured this time keep their last result.
// Usage: node test-quality.mjs <reports folder> <plan.json of test-quality-repos.mjs> <scores.json to write>
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const WEAKEST = 5;
const TODAY = new Date().toISOString().slice(0, 10);
const RUN = `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`;

const [folder, planFile, scoresFile] = process.argv.slice(2);
const scores = {};
const rows = [];
const details = [];

for (const { repo, fingerprint, changed, previous } of JSON.parse(readFileSync(planFile, "utf8"))) {
    const report = changed ? findReport(join(folder, `stryker-${repo}`)) : null;
    if (changed && !report) {
        rows.push(`| ${repo} | ⚠️ no result | | | | |`);
        // Its old fingerprint no longer matches, so the next run tries again.
        if (previous) scores[repo] = previous;
        continue;
    }

    const result = report ? { fingerprint, date: TODAY, run: RUN, ...measure(report) } : previous;
    scores[repo] = result;
    const { score, total, weakest } = result;
    const since = report ? trend(score, previous?.score) : `unchanged since [${result.date}](${result.run})`;
    rows.push(
        `| ${repo} | ${light(score)} **${format(score)}** | ${since} | ${total.caught} | ${total.survived} | ${total.uncovered} |`,
    );
    details.push(
        `### ${repo}`,
        "",
        "| File | Score | Survived | Not covered |",
        "| --- | ---: | ---: | ---: |",
        ...weakest.map((file) => `| ${file.path} | ${format(percent(file))} | ${file.survived} | ${file.uncovered} |`),
        "",
    );
}

writeFileSync(scoresFile, JSON.stringify(scores, null, 4));
console.log(
    [
        "# Test quality",
        "",
        "Stryker injected small bugs in each backend, one at a time. The score is the share that the tests caught.",
        "",
        "| Repository | Score | Since last report | Caught | Survived | Not covered |",
        "| --- | --- | ---: | ---: | ---: | ---: |",
        ...rows,
        "",
        "🟢 80 % or more · 🟡 65 % or more · 🔴 below 65 %",
        "",
        "- **Survived**: tests run this code, but none fails when it is wrong. An assertion is missing.",
        "- **Not covered**: no test runs this code.",
        "",
        "The `stryker-*` artifacts below hold the full HTML reports, with each surviving bug in its source file.",
        "A backend without any change is not measured again: its date links to the run that holds its report.",
        "",
        "## Where to write the next tests",
        "",
        ...details,
    ].join("\n"),
);

function measure(report) {
    const files = Object.entries(report.files).map(([path, file]) => ({ path: shorten(path), ...count(file.mutants) }));
    const total = sum(files);
    const weakest = files
        .filter((file) => file.survived + file.uncovered > 0)
        .sort((a, b) => b.survived + b.uncovered - (a.survived + a.uncovered))
        .slice(0, WEAKEST);
    return { score: percent(total), total, weakest };
}

function findReport(directory) {
    if (!existsSync(directory)) return null;
    const file = readdirSync(directory, { recursive: true }).find((name) => name.endsWith("mutation-report.json"));
    return file ? JSON.parse(readFileSync(join(directory, file), "utf8")) : null;
}

function count(mutants) {
    const of = (...statuses) => mutants.filter((mutant) => statuses.includes(mutant.status)).length;
    return { caught: of("Killed", "Timeout"), survived: of("Survived"), uncovered: of("NoCoverage") };
}

function sum(files) {
    const add = (key) => files.reduce((total, file) => total + file[key], 0);
    return { caught: add("caught"), survived: add("survived"), uncovered: add("uncovered") };
}

function percent({ caught, survived, uncovered }) {
    const total = caught + survived + uncovered;
    return total === 0 ? null : (100 * caught) / total;
}

function format(score) {
    return score === null ? "n/a" : `${score.toFixed(1)} %`;
}

function light(score) {
    if (score === null) return "⚪";
    return score >= 80 ? "🟢" : score >= 65 ? "🟡" : "🔴";
}

function trend(score, before) {
    if (score === null || before === undefined || before === null) return "first report";
    const change = score - before;
    return Math.abs(change) < 0.05 ? "=" : `${change > 0 ? "▲ +" : "▼ "}${change.toFixed(1)}`;
}

/** Keeps the path from the project folder on. */
function shorten(path) {
    const parts = path.replaceAll("\\", "/").split("/");
    const project = parts.findLastIndex((part) => /\.Consumer$|^Gateway$|^GamersCommunity\.Core$/.test(part));
    return parts.slice(project + 1).join("/");
}
