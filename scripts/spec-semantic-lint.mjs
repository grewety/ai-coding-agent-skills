function specBlocks(text, heading, normalizeName = name => name) {
  const parts = text.split(heading);
  const blocks = new Map([[null, parts[0]]]);
  for (let i = 1; i < parts.length; i += 2) {
    blocks.set(normalizeName(parts[i]).trim().replace(/\s+#+$/, ""), parts[i + 1]);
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
const scenarios = (text, normalizeName) => specBlocks(text, /^####[ \t]*Scenario:[ \t]*(.+)$/gim, normalizeName);
const startsWithBlankLine = /^\n[ \t]*\n/;
const inlineMarkup = /<!--[\s\S]*?-->|(?<!`)(`+)(?!`)[^\n]*?(?<!`)\1(?!`)/g;
const formattingName = name => prose(name, "<!---->");
const annotationName = name => prose(name, "").trim();
const formattingBlocks = text => scenarios(text.replace(inlineMarkup, markup =>
  markup.startsWith("<!--") && markup.includes("\n") ? "<!---->" : markup), formattingName);
const normativeKeywords = text => text.replace(inlineMarkup, " ").match(/\b(?:SHALL|MUST)\b/g) ?? [];
const countOnly = text => (text.replace(inlineMarkup, " ").match(/\bonly\b/gi) ?? []).length;
const spans = text => [...text.matchAll(/(?<!`)`([^`\n]+)`(?!`)/g)].map(match => match[1]);
const cadence = (text, prefix = String.raw`\bat\s+least\s+every`) => [...text.matchAll(RegExp(prefix +
  "\\s*(\\d+(?:\\.\\d+)?)(?:\\s*([smhdw]|secs?|seconds?|mins?|minutes?|hrs?|hours?|days?|weeks?))?\\b", "gi"))]
  .map(([, number, unit]) => number + (unit?.[0].toLowerCase() ?? ""));
const conflation = /\b(?:(?:absent|missing)(?:\s*\/\s*|\s+or\s+)uncertain|uncertain(?:\s*\/\s*|\s+or\s+)(?:absent|missing))\b/i;
const preservesUncertain = text => text.split(/;|[.!?]\s+|\n(?=\s*[-*+] |\n)/).some(clause =>
  /\buncertain\b/i.test(clause) && !conflation.test(clause) &&
  /\b(?:intact|no-op|unchanged|preserv\w*|refus\w*|fail(?:s|ed)?[- ]closed|keep\w*)\b/i.test(clause));

export function checkModifiedSpecSemantics(base, delta, path, { fail, formatting = true }) {
  const prior = specRequirements(base, /^##[ \t]+Requirements[ \t#]*$/im);
  let clean = true;
  for (const [name, body] of specRequirements(delta, /^##[ \t]+MODIFIED Requirements[ \t#]*$/im)) {
    if (!name || !prior.has(name)) continue;
    const reject = message => {
      clean = false;
      fail(path + ': ' + name + ': ' + message);
    };
    const baseBody = prior.get(name);
    if (formatting !== false) {
      for (const quote of "\u2018\u2019\u201C\u201D") {
        if (body.includes(quote) && !baseBody.includes(quote)) reject("Introduced typographic quote: " + quote);
      }
      const baseFormatted = formattingBlocks(baseBody);
      const formatted = formattingBlocks(body);
      const annotations = body.match(inlineMarkup) ?? [];
      const statement = formatted.get(null);
      const requirementName = annotationName(name);
      const sharedName = formatted.has(formattingName(name)) ||
        [...formatted.keys()].some(scenario => scenario !== null && annotationName(scenario) === requirementName);
      const baseKeywords = new Set(normativeKeywords(baseFormatted.get(null)));
      const introduced = baseKeywords.has("SHALL") ? "MUST" : "SHALL";
      const switchAnnotation = "<!-- switch-normative: " + requirementName + " -->";
      if (baseKeywords.size === 1 && normativeKeywords(statement).includes(introduced) &&
          !statement.match(inlineMarkup)?.includes(switchAnnotation)) {
        reject("Introduced normative keyword " + introduced +
          "; use " + [...baseKeywords][0] + " as in the base requirement or add " + switchAnnotation);
      }
      for (const [scenario, text] of baseFormatted) {
        const next = formatted.get(scenario);
        if (next === undefined) continue;
        if (scenario && startsWithBlankLine.test(text) && /\S/.test(text) && !startsWithBlankLine.test(next)) {
          reject("Removed blank line after scenario heading: " + scenario);
        }
        const target = scenario === null ? requirementName : annotationName(scenario);
        const annotation = "<!-- drop-only: " + target + " -->";
        // A shared name requires the annotation in the block whose count drops.
        const scope = sharedName && target === requirementName ? next.match(inlineMarkup) ?? [] : annotations;
        if (countOnly(next) < countOnly(text) && !scope.includes(annotation)) {
          reject("Dropped 'only' in " + (scenario ? "scenario " + target : "requirement body") +
            "; restore it or add " + annotation);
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
