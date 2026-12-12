function specBlocks(text, heading) {
  const parts = text.split(heading);
  const blocks = new Map([[null, parts[0]]]);
  for (let i = 1; i < parts.length; i += 2) {
    blocks.set(parts[i].trim().replace(/\s+#+$/, ""), parts[i + 1]);
  }
  return blocks;
}

function specRequirements(source, section) {
  const text = source.replace(/\r\n?/g, "\n")
    .replace(/^ {0,3}((`|~)\2{2,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1\2*[ \t]*$|(?![\s\S]))/gm, "");
  const body = text.split(section)[1]?.split(/^##[ \t]/m)[0];
  return specBlocks(body ?? "", /^###[ \t]*Requirement:[ \t]*(.+)$/gim);
}

const prose = (text, comment = " ") => text.replace(/<!--[\s\S]*?-->/g, comment);
const scenarios = text => specBlocks(text, /^####[ \t]*Scenario:[ \t]*(.+)$/gim);
const startsWithBlankLine = /^\n[ \t]*\n/;
const spans = text => [...text.matchAll(/(?<!`)`([^`\n]+)`(?!`)/g)].map(match => match[1]);
const cadence = (text, prefix = String.raw`\bat\s+least\s+every`) => [...text.matchAll(RegExp(prefix +
  "\\s*(\\d+(?:\\.\\d+)?)(?:\\s*([smhdw]|secs?|seconds?|mins?|minutes?|hrs?|hours?|days?|weeks?))?\\b", "gi"))]
  .map(([, number, unit]) => number + (unit?.[0].toLowerCase() ?? ""));
const conflation = /\b(?:(?:absent|missing)(?:\s*\/\s*|\s+or\s+)uncertain|uncertain(?:\s*\/\s*|\s+or\s+)(?:absent|missing))\b/i;
const preservesUncertain = text => text.split(/;|[.!?]\s+|\n(?=\s*[-*+] |\n)/).some(clause =>
  /\buncertain\b/i.test(clause) && !conflation.test(clause) &&
  /\b(?:intact|no-op|unchanged|preserv\w*|refus\w*|fail(?:s|ed)?[- ]closed|keep\w*)\b/i.test(clause));

export function checkModifiedSpecSemantics(base, delta, path, { fail }) {
  const prior = specRequirements(base, /^##[ \t]+Requirements[ \t#]*$/im);
  // Archive replays compare historical deltas with today's specs, which may
  // already contain formatting repairs. Accept full and archive-relative paths.
  const archived = /^(?:openspec[/\\]changes[/\\]archive[/\\])?\d{4}-\d{2}-\d{2}-[^/\\]+[/\\]specs[/\\]/.test(path);
  let clean = true;
  for (const [name, body] of specRequirements(delta, /^##[ \t]+MODIFIED Requirements[ \t#]*$/im)) {
    if (!name || !prior.has(name)) continue;
    const reject = message => {
      clean = false;
      fail(path + ': ' + name + ': ' + message);
    };
    const baseBody = prior.get(name);
    if (!archived) {
      for (const quote of "\u2018\u2019\u201C\u201D") {
        if (body.includes(quote) && !baseBody.includes(quote)) reject("Introduced typographic quote: " + quote);
      }
      const formatted = scenarios(prose(body, "<!---->"));
      for (const [scenario, text] of scenarios(prose(baseBody, "<!---->"))) {
        if (!scenario || !startsWithBlankLine.test(text) || !/\S/.test(text)) continue;
        const next = formatted.get(scenario);
        if (next !== undefined && !startsWithBlankLine.test(next)) {
          reject("Removed blank line after scenario heading: " + scenario);
        }
      }
    }
    const before = prose(baseBody);
    const after = prose(body);
    const inversions = new Set();
    const compareCadence = (old, next) => {
      const retained = cadence(next);
      for (const value of cadence(next, "(?:>=|≥)")) {
        if (!retained.includes(value) && cadence(old).includes(value)) inversions.add(value);
      }
    };
    compareCadence(before, after);
    const scopes = scenarios(after);
    for (const [scenario, text] of scenarios(before)) {
      const next = scopes.get(scenario);
      if (next !== undefined) compareCadence(text, next);
      else if (!body.includes("<!-- drop-scenario: " + scenario + " -->")) reject("Dropped scenario: " + scenario);
    }
    for (const value of inversions) reject("Cadence inversion: " + value);
    const literals = new Set(spans(before));
    for (const span of spans(after)) {
      const parts = span.split(/\s+(?:or|via)\s+/);
      if (new Set(parts).size > 1 && !literals.has(span) && parts.every(part => literals.has(part))) {
        reject('Merged literal span: `' + span + '`');
      }
    }
    if (conflation.test(after) && preservesUncertain(before) && !preservesUncertain(after)) {
      reject("Fail-closed conflation: distinct uncertain outcome lost");
    }
  }
  return clean;
}
