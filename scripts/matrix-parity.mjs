export const unquote = value => /^["']/.test(value ?? "") ? value.slice(1, -1) : value;

export function scriptTokens(source) {
  const tokens = [];
  const next = /(\s+|#![^\r\n]*|\/\/[^\r\n]*|\/\*[\s\S]*?\*\/)|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|[A-Za-z_$][\w$]*|\d[\w.]*|=>|\?\.|&&|\|\||[^\s]/gy;
  const templateChunk = /(?:\\[\s\S]|\$(?!\{)|[^`\\$])*(?:\$\{|`|$)/y;
  // Each active interpolation tracks its own nested code braces.
  const interpolationDepths = [];
  const regexLiteral = /\/(?:\\[^\r\n]|\[(?:\\[^\r\n]|[^\]\\\r\n])*\]|[^/[\r\n\\])+\/[a-z]*/y;
  const beforeRegex = new Set([undefined, "(", "[", "{", "=", ":", ",", ";", "!", "?", "&&", "||", "return", "throw", "=>"]);
  const lineBreak = /\r\n|[\n\r\u2028\u2029]/gu;
  let nextLineBreak = lineBreak.exec(source);
  let line = 1;
  for (let match; (match = next.exec(source));) {
    let value = match[0];
    if (!match[1]) {
      const depth = interpolationDepths.length - 1;
      const template = depth >= 0 || value === "`";
      if (value === "`" || (depth >= 0 && value === "}" && interpolationDepths[depth] === 0)) {
        if (value === "}") interpolationDepths.pop();
        templateChunk.lastIndex = next.lastIndex;
        const chunk = templateChunk.exec(source);
        if (chunk) {
          value += chunk[0];
          next.lastIndex = templateChunk.lastIndex;
          if (value.endsWith("${")) interpolationDepths.push(0);
        }
      } else if (depth >= 0 && value === "{") {
        interpolationDepths[depth]++;
      } else if (depth >= 0 && value === "}") {
        interpolationDepths[depth]--;
      }
      if (value === "/") {
        const previous = tokens.at(-1)?.value;
        const afterCase = previous === "case" && ![".", "?."].includes(tokens.at(-2)?.value);
        if (beforeRegex.has(previous) || previous?.endsWith("${") || afterCase) {
          regexLiteral.lastIndex = match.index;
          const regex = regexLiteral.exec(source);
          if (regex) {
            value = regex[0];
            next.lastIndex = regexLiteral.lastIndex;
          }
        }
      }
      tokens.push({ value, line, template });
    }
    while (nextLineBreak && nextLineBreak.index < next.lastIndex) {
      line++;
      nextLineBreak = lineBreak.exec(source);
    }
  }
  return tokens;
}

export function createMatrixParity({ exists, read, parseYaml }) {
  return function checkMatrixParity(repo, { fail }) {
    const ci = ".github/workflows/ci.yml";
    if (!exists(repo, ci)) return;
    const jobs = parseYaml(read(repo, ci))?.jobs;
    const tables = jobs?.classify?.steps?.find(step => step.id === "paths")?.env;
    const include = parseYaml(tables?.GITHUB_HOSTED_MATRIX ?? "");
    if (!Array.isArray(include)) throw new Error(ci + " is missing the verify-native include matrix");
    // Match the static assertions independent of line breaks, indentation and trailing commas.
    const staticSource = file => scriptTokens(read(repo, file)).map(({ value, template }, index, tokens) => {
      if (template || (value.startsWith("/") && value.length > 1)) return "#";
      if (value === "," && /^[\])}]$/.test(tokens[index + 1]?.value)) return "";
      if (/^'[\w-]+'$/.test(value)) return JSON.stringify(unquote(value));
      return value.startsWith("'") ? "#" : value;
    }).join("");
    const publishing = staticSource("tests/publishing.test.mjs");
    const hardening = staticSource("tests/workflow-hardening.test.mjs");
    const publishingOS = /newSet\(include\.map\(\(\{os\}\)=>os\)\)\],(\["[^\r\n]*?"\])\)/.exec(publishing);
    const hardeningOS = /for\(const\[os,platform\]of(\[\["[^\r\n]*?"\]\])\)/.exec(hardening);
    const actualOS = [...new Set(include.map(entry => entry.os))];
    const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
    if (!publishingOS || !same(actualOS, JSON.parse(publishingOS[1]))) {
      fail(ci + " OS order disagrees with tests/publishing.test.mjs");
    }
    if (!hardeningOS || !same([...actualOS].sort(), JSON.parse(hardeningOS[1]).map(([os]) => os).sort())) {
      fail(ci + " OS coverage disagrees with tests/workflow-hardening.test.mjs");
    }
    const expectedShardCounts = new Map([
      ["macos-latest", { count: 1, label: "one" }],
      ["windows-latest", { count: 8, label: "eight" }],
    ]);
    for (const os of actualOS) {
      const shards = include.filter(entry => entry.os === os).map(({ shard, total_shards }) => [shard, total_shards]);
      const expectedCount = expectedShardCounts.get(os);
      if (os === "ubuntu-latest" && shards.length !== 1) {
        fail(ci + " must schedule one ubuntu-latest job");
      } else if (expectedCount && shards.length !== expectedCount.count) {
        const unit = expectedCount.count === 1 ? "job" : "shards";
        fail(ci + " must schedule " + expectedCount.label + " " + os + " " + unit);
      }
      const coverage = Array.from({ length: shards.length }, (_, index) => [index + 1, shards.length]);
      if (!same([...shards].sort(([a], [b]) => a - b), coverage)) {
        fail(ci + " " + os + " shards do not provide full, unique coverage");
      }
      if (!expectedCount) continue;
      const variable = os.split("-")[0] + "Shards";
      const assertion = new RegExp('assert\\.deepEqual\\(' + variable +
        '\\.map\\(\\(\\{shard,total_shards\\}\\)=>\\[shard,total_shards\\]\\),(\\[[\\d,\\[\\]]+\\])\\)');
      const expected = assertion.exec(publishing);
      if (!expected || !same(shards, JSON.parse(expected[1]))) {
        fail(ci + " " + os + " shard matrix disagrees with tests/publishing.test.mjs");
      }
    }
    const managed = [
      ["blacksmith-4vcpu-ubuntu-2404", 1],
      ["blacksmith-6vcpu-macos-latest", 2],
      ["blacksmith-4vcpu-windows-2025", 6],
    ].flatMap(([os, total_shards]) => Array.from({ length: total_shards }, (_, index) => {
      const shard = index + 1;
      const label = total_shards === 1 ? os : `${os} (${shard}/${total_shards})`;
      return { os, shard, total_shards, label };
    }));
    if (!same(parseYaml(tables.BLACKSMITH_MATRIX ?? ""), managed)) fail(ci + " has an invalid Blacksmith matrix");
  };
}
