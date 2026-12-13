// Turns the Stryker JSON reports of every repository into one Markdown report, on stdout.
// MATRIX holds the output of test-quality-repos.mjs.
// Usage: node test-quality.mjs <reports folder> <previous scores.json> <scores.json to write>
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const REPOS = JSON.parse(process.env.MATRIX).include.map(({ repo }) => repo);
const WEAKEST = 5;

const [folder, previousFile, scoresFile] = process.argv.slice(2);
const previous = existsSync(previousFile) ? JSON.parse(readFileSync(previousFile, "utf8")) : {};
const scores = {};
const rows = [];
const details = [];

for (const repo of REPOS) {
    const report = findReport(join(folder, `stryker-${repo}`));
    if (!report) {
        rows.push(`| ${repo} | ⚠️ no result | | | | |`);
        continue;
    }

    const files = Object.entries(report.files).map(([path, file]) => ({ path, ...count(file.mutants) }));
    const total = sum(files);
    const score = percent(total);
    scores[repo] = score;
    rows.push(
        `| ${repo} | ${light(score)} **${format(score)}** | ${trend(score, previous[repo])} | ${total.caught} | ${total.survived} | ${total.uncovered} |`,
    );

    const weakest = files
        .filter((file) => file.survived + file.uncovered > 0)
        .sort((a, b) => b.survived + b.uncovered - (a.survived + a.uncovered))
        .slice(0, WEAKEST);
    details.push(
        `### ${repo}`,
        "",
        "| File | Score | Survived | Not covered |",
        "| --- | ---: | ---: | ---: |",
        ...weakest.map(
            (file) => `| ${shorten(file.path)} | ${format(percent(file))} | ${file.survived} | ${file.uncovered} |`,
        ),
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
        "",
        "## Where to write the next tests",
        "",
        ...details,
    ].join("\n"),
);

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
