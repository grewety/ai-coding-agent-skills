// This parser walks ECMAScript module syntax only far enough to distinguish
// bindings and references. It does not evaluate code or validate early errors.
const globals = new Set(`
  Buffer URL URLSearchParams TextDecoder TextEncoder process console Math JSON
  Set Map WeakSet WeakMap Promise Error RegExp Object Array Number String Boolean
  Date BigInt Intl Symbol Reflect Proxy AbortController AbortSignal setTimeout
  clearTimeout setInterval clearInterval queueMicrotask structuredClone fetch
  globalThis undefined NaN Infinity isFinite isNaN parseInt parseFloat encodeURI
  decodeURI encodeURIComponent decodeURIComponent atob btoa crypto performance
  Uint8Array Int32Array SharedArrayBuffer Atomics DataView ArrayBuffer TypeError
  RangeError SyntaxError ReferenceError URIError EvalError AggregateError WeakRef
  FinalizationRegistry Event EventTarget DOMException
`.trim().split(/\s+/));

const lineBreak = /\r\n|[\r\n\u2028\u2029]/u;
const assignment = new Set("= += -= *= /= %= **= <<= >>= >>>= &= ^= |= &&= ||= ??=".split(" "));
const unary = new Set("! ~ + - ++ -- typeof void delete await".split(" "));
const precedence = new Map([
  [",", 1], ["?", 3], ["??", 4], ["||", 4], ["&&", 5], ["|", 6], ["^", 7], ["&", 8],
  ["==", 9], ["!=", 9], ["===", 9], ["!==", 9], ["<", 10], ["<=", 10], [">", 10],
  [">=", 10], ["in", 10], ["instanceof", 10], ["<<", 11], [">>", 11], [">>>", 11],
  ["+", 12], ["-", 12], ["*", 13], ["/", 13], ["%", 13], ["**", 14],
  ...[...assignment].map(operator => [operator, 2]),
]);

class Lexer {
  offset = 0;
  pending = [];
  trivia = /(?:\s+|\/\/[^\r\n\u2028\u2029]*|\/\*[\s\S]*?\*\/)+/uy;
  identifier = /(?:[$_\p{ID_Start}]|\\u(?:[\da-fA-F]{4}|\{[\da-fA-F]+\}))(?:[$\u200c\u200d\p{ID_Continue}]|\\u(?:[\da-fA-F]{4}|\{[\da-fA-F]+\}))*/uy;
  number = /(?:0[xX][\da-fA-F_]+n?|0[bB][01_]+n?|0[oO][0-7_]+n?|(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?[\d_]+)?n?)/y;
  string = /"(?:[^"\\]|\\[\s\S])*"|'(?:[^'\\]|\\[\s\S])*'/y;
  punctuator = /(?:>>>=|===|!==|>>>|\*\*=|&&=|\|\|=|\?\?=|<<=|>>=|\.\.\.|\?\.(?!\d)|=>|\+\+|--|\*\*|&&|\|\||\?\?|<<|>>|[+*/%&|^=!<>-]=|[{}()[\].;,?:~!+*/%&|^=<>#`-])/y;
  regexp = /\/(?:[^/\\[\r\n\u2028\u2029]|\\[^\r\n\u2028\u2029]|\[(?:[^\]\\\r\n\u2028\u2029]|\\[^\r\n\u2028\u2029])*\])+\/[a-z]*/y;
  templateChunk = /(?:[^$`\\]|\\[\s\S]|\$(?!\{))*(?:`|\$\{)/y;

  constructor(source) {
    this.source = source;
    if (source.startsWith("#!")) {
      const end = source.search(lineBreak);
      this.offset = end < 0 ? source.length : end;
    }
  }

  scan(pattern) {
    pattern.lastIndex = this.offset;
    const match = pattern.exec(this.source);
    if (match) this.offset = pattern.lastIndex;
    return match?.[0];
  }

  next() {
    const trivia = this.scan(this.trivia);
    const offset = this.offset;
    const newline = trivia !== undefined && lineBreak.test(trivia);
    if (offset >= this.source.length) return { text: "", kind: "end", offset, newline };
    const identifier = this.scan(this.identifier);
    if (identifier) {
      const text = identifier.includes("\\") ? identifier.replace(/\\u(?:\{([\da-fA-F]+)\}|([\da-fA-F]{4}))/g,
        (_, codePoint, codeUnit) => String.fromCodePoint(parseInt(codePoint ?? codeUnit, 16))) : identifier;
      return { text, kind: "identifier", offset, newline };
    }
    const literal = this.scan(this.number) ?? this.scan(this.string);
    if (literal) return { text: literal, kind: "literal", offset, newline };
    const text = this.scan(this.punctuator);
    if (text) return { text, kind: "punctuator", offset, newline };
    throw this.error("Unexpected character", offset);
  }

  peek(distance = 0) {
    while (this.pending.length <= distance) this.pending.push(this.next());
    return this.pending[distance];
  }

  take() {
    return this.pending.shift() ?? this.next();
  }

  // The parser decides whether a slash opens a regexp and when raw template
  // text resumes. Discard ordinary token lookahead before scanning either.
  raw(pattern, offset) {
    this.pending.length = 0;
    this.offset = offset;
    const text = this.scan(pattern);
    if (!text) throw this.error("Unterminated regexp or template", offset);
    return text;
  }

  line(offset) {
    return this.source.slice(0, offset).split(lineBreak).length;
  }

  error(message, offset) {
    return new SyntaxError(`Line ${this.line(offset)}: ${message}`);
  }
}

class Scope {
  bindings = new Set();
  references = [];

  constructor(parent, variable = false) {
    this.parent = parent;
    this.variable = variable ? this : parent.variable;
  }

  has(name) {
    for (let scope = this; scope; scope = scope.parent) {
      if (scope.bindings.has(name)) return true;
    }
    return globals.has(name);
  }
}

class ModuleScopeParser {
  root = new Scope(null, true);
  scopes = [this.root];
  bindingTokens = new Set();
  typeofGuards = new Set();

  constructor(source) {
    this.lexer = new Lexer(source);
  }

  text(distance = 0) {
    return this.lexer.peek(distance).text;
  }

  take() {
    return this.lexer.take();
  }

  eat(text) {
    if (this.text() !== text) return false;
    this.take();
    return true;
  }

  expect(text) {
    if (!this.eat(text)) this.unexpected(`Expected '${text}'`);
  }

  unexpected(message = "Unexpected token") {
    const { text, offset } = this.lexer.peek();
    throw this.lexer.error(`${message}, found ${text || "end of file"}`, offset);
  }

  identifier() {
    if (this.lexer.peek().kind !== "identifier") this.unexpected("Expected an identifier");
    return this.take();
  }

  child(parent, variable = false) {
    const scope = new Scope(parent, variable);
    this.scopes.push(scope);
    return scope;
  }

  reference(scope, token) {
    scope.references.push(token);
    return token;
  }

  // Pattern-shaped expressions retain only the nodes that can introduce
  // bindings. Computed keys and default values keep their ordinary references.
  bind(scope, pattern) {
    if (!pattern) return;
    if (Array.isArray(pattern)) {
      for (const item of pattern) this.bind(scope, item);
    } else {
      scope.bindings.add(pattern.text);
      this.bindingTokens.add(pattern);
    }
  }

  binding(scope, target = scope) {
    this.bind(target, this.text() === "{" || this.text() === "["
      ? this.atom(scope) : this.identifier());
  }

  endStatement() {
    if (this.eat(";")) return;
    if (this.text() && this.text() !== "}" && !this.lexer.peek().newline) {
      this.unexpected("Expected a statement boundary");
    }
  }

  block(scope) {
    this.expect("{");
    while (!this.eat("}")) this.statement(scope);
  }

  variables(scope, inFor = false) {
    const target = this.take().text === "var" ? scope.variable : scope;
    do {
      this.binding(scope, target);
      if (this.eat("=")) this.expression(scope, 2, !inFor);
    } while (this.eat(","));
  }

  statement(scope) {
    if (this.lexer.peek().kind === "identifier" && this.text(1) === ":") {
      this.take();
      this.take();
      this.statement(scope);
      return;
    }
    switch (this.text()) {
      case ";": this.take(); return;
      case "{": this.block(this.child(scope)); return;
      case "const": case "let": case "var":
        this.variables(scope);
        break;
      case "async":
        if (this.text(1) === "function" && !this.lexer.peek(1).newline) {
          this.take();
          this.function(scope, true);
          return;
        }
        this.expression(scope);
        break;
      case "function": this.function(scope, true); return;
      case "class": this.class(scope, true); return;
      case "import":
        if (!["(", "."].includes(this.text(1))) {
          this.import(scope);
          return;
        }
        this.expression(scope);
        break;
      case "export": this.export(scope); return;
      case "return": case "throw":
        this.take();
        if (!this.lexer.peek().newline && ![";", "}", ""].includes(this.text())) this.expression(scope);
        break;
      case "break": case "continue":
        this.take();
        if (!this.lexer.peek().newline && this.lexer.peek().kind === "identifier") this.take();
        break;
      case "debugger": this.take(); break;
      case "if":
        this.take();
        this.condition(scope);
        this.statement(scope);
        if (this.eat("else")) this.statement(scope);
        return;
      case "while":
        this.take();
        this.condition(scope);
        this.statement(scope);
        return;
      case "do":
        this.take();
        this.statement(scope);
        this.expect("while");
        this.condition(scope);
        this.eat(";");
        return;
      case "for": this.forStatement(this.child(scope)); return;
      case "switch": this.switchStatement(scope); return;
      case "try":
        this.take();
        this.block(this.child(scope));
        if (this.eat("catch")) {
          const caught = this.child(scope);
          if (this.eat("(")) {
            this.binding(caught);
            this.expect(")");
          }
          this.block(this.child(caught));
        }
        if (this.eat("finally")) this.block(this.child(scope));
        return;
      default:
        this.expression(scope);
    }
    this.endStatement();
  }

  condition(scope) {
    this.expect("(");
    this.expression(scope);
    this.expect(")");
  }

  forStatement(scope) {
    this.expect("for");
    this.eat("await");
    this.expect("(");
    if (["let", "const", "var"].includes(this.text())) this.variables(scope, true);
    else if (this.text() !== ";") this.expression(scope, 1, false);
    if (this.eat("in") || this.eat("of")) this.expression(scope);
    else {
      this.expect(";");
      if (this.text() !== ";") this.expression(scope);
      this.expect(";");
      if (this.text() !== ")") this.expression(scope);
    }
    this.expect(")");
    this.statement(scope);
  }

  switchStatement(parent) {
    this.expect("switch");
    this.condition(parent);
    const scope = this.child(parent);
    this.expect("{");
    while (!this.eat("}")) {
      if (this.eat("case")) {
        this.expression(scope);
        this.expect(":");
      } else if (this.eat("default")) this.expect(":");
      else this.statement(scope);
    }
  }

  import(scope) {
    this.expect("import");
    if (this.lexer.peek().kind !== "literal") {
      const defaultImport = this.lexer.peek().kind === "identifier";
      if (defaultImport) this.bind(scope, this.identifier());
      if (!defaultImport || this.eat(",")) {
        if (this.eat("*")) {
          this.expect("as");
          this.bind(scope, this.identifier());
        } else {
          this.expect("{");
          for (const token of this.list("}", () => {
            const imported = this.take();
            return this.eat("as") ? this.identifier() : imported;
          })) this.bind(scope, token);
        }
      }
      this.expect("from");
    }
    this.moduleSource(scope);
  }

  export(scope) {
    this.expect("export");
    if (this.eat("*")) {
      if (this.eat("as")) this.take();
      this.expect("from");
      this.moduleSource(scope);
    } else if (this.eat("{")) {
      const names = this.list("}", () => {
        const local = this.take();
        if (this.eat("as")) this.take();
        return local;
      });
      if (this.eat("from")) this.moduleSource(scope);
      else {
        for (const token of names) this.reference(scope, token);
        this.endStatement();
      }
    } else if (this.eat("default") && !["function", "class"].includes(this.text()) &&
        !(this.text() === "async" && this.text(1) === "function" && !this.lexer.peek(1).newline)) {
      this.expression(scope, 2);
      this.endStatement();
    } else this.statement(scope);
  }

  moduleSource(scope) {
    if (this.lexer.peek().kind !== "literal") this.unexpected("Expected a module specifier");
    this.take();
    if (this.eat("with")) this.object(scope);
    this.endStatement();
  }

  list(close, item) {
    const items = [];
    while (this.text() !== close) {
      items.push(item());
      if (!this.eat(",")) break;
    }
    this.expect(close);
    return items;
  }

  function(parent, declaration = false) {
    this.expect("function");
    this.eat("*");
    const scope = this.child(parent);
    if (this.lexer.peek().kind === "identifier") {
      this.bind(declaration ? parent : scope, this.identifier());
    }
    this.method(scope);
  }

  method(parent) {
    const params = this.child(parent);
    params.bindings.add("arguments");
    this.expect("(");
    for (const pattern of this.list(")", () => this.argument(params))) this.bind(params, pattern);
    this.block(this.child(params, true));
  }

  class(parent, declaration = false) {
    this.expect("class");
    const scope = this.child(parent);
    if (this.text() !== "extends" && this.lexer.peek().kind === "identifier") {
      this.bind(declaration ? parent : scope, this.identifier());
    }
    if (this.eat("extends")) this.expression(scope, 15);
    this.expect("{");
    while (!this.eat("}")) {
      if (this.eat(";")) continue;
      if (this.text() === "static" && this.text(1) === "{") {
        this.take();
        this.block(this.child(scope, true));
        continue;
      }
      if (this.text() === "static" && this.nextIsKey()) this.take();
      this.propertyKey(scope);
      if (this.text() === "(") this.method(scope);
      else {
        if (this.eat("=")) this.expression(scope, 2);
        this.endStatement();
      }
    }
  }

  nextIsKey() {
    const next = this.lexer.peek(1);
    return next.kind === "identifier" || next.kind === "literal" || ["[", "*", "#"].includes(next.text);
  }

  propertyKey(scope) {
    if (["get", "set", "async"].includes(this.text()) && this.nextIsKey() &&
        (this.text() !== "async" || !this.lexer.peek(1).newline)) this.take();
    this.eat("*");
    if (this.eat("[")) {
      this.expression(scope, 2);
      this.expect("]");
    } else if (this.eat("#")) this.identifier();
    else return this.take();
  }

  object(scope) {
    this.expect("{");
    return this.list("}", () => {
      if (this.eat("...")) return this.expression(scope, 2);
      const key = this.propertyKey(scope);
      if (this.eat(":")) return this.expression(scope, 2);
      if (this.text() === "(") {
        this.method(scope);
        return;
      }
      if (key?.kind !== "identifier") this.unexpected("Expected an object property");
      this.reference(scope, key);
      if (this.eat("=")) this.expression(scope, 2);
      return key;
    });
  }

  argument(scope) {
    this.eat("...");
    return this.expression(scope, 2);
  }

  arrow(scope, patterns) {
    for (const pattern of patterns) this.bind(scope, pattern);
    if (this.text() === "{") this.block(this.child(scope, true));
    else this.expression(scope, 2);
  }

  template(scope, start) {
    let offset = start.offset + 1;
    while (!this.lexer.raw(this.lexer.templateChunk, offset).endsWith("`")) {
      this.expression(scope);
      if (this.text() !== "}") this.unexpected("Expected a template interpolation boundary");
      offset = this.take().offset + 1;
    }
  }

  atom(scope) {
    const next = this.text();
    if (next === "{") return this.object(scope);
    if (next === "function") return this.function(scope);
    if (next === "class") return this.class(scope);
    if (this.eat("[")) return this.list("]", () => this.text() === "," ? undefined : this.argument(scope));
    if (this.eat("(")) {
      const params = this.child(scope);
      const expressions = this.list(")", () => this.argument(params));
      if (this.eat("=>")) {
        this.arrow(params, expressions);
        return;
      }
      return expressions;
    }
    if (next === "async" && !this.lexer.peek(1).newline) {
      if (this.text(1) === "function") {
        this.take();
        return this.function(scope);
      }
      if (this.text(1) === "(") {
        const token = this.take();
        this.expect("(");
        const params = this.child(scope);
        const expressions = this.list(")", () => this.argument(params));
        if (this.eat("=>")) this.arrow(params, expressions);
        else this.reference(scope, token);
        return;
      }
      if (this.lexer.peek(1).kind === "identifier" && this.text(2) === "=>") {
        this.take();
        const parameter = this.take();
        this.take();
        this.arrow(this.child(scope), [parameter]);
        return;
      }
    }
    const token = this.take();
    if (next === "`") this.template(scope, token);
    else if (next === "/" || next === "/=") this.lexer.raw(this.lexer.regexp, token.offset);
    else if (token.kind === "identifier") {
      if (["true", "false", "null", "this", "super", "import"].includes(next)) return;
      if (this.eat("=>")) this.arrow(this.child(scope), [token]);
      else return this.reference(scope, token);
    } else if (token.kind !== "literal") {
      throw this.lexer.error(`Unexpected token ${next || "at end of file"}`, token.offset);
    }
  }

  postfix(scope, left, calls = true) {
    for (;;) {
      const optional = this.eat("?.");
      if ((calls || optional) && this.eat("(")) {
        this.list(")", () => this.argument(scope));
      } else if (this.eat("[")) {
        this.expression(scope);
        this.expect("]");
      } else if (optional || this.eat(".")) {
        this.eat("#");
        this.identifier();
      } else if (this.text() === "`") this.template(scope, this.take());
      else if (["++", "--"].includes(this.text()) && !this.lexer.peek().newline) this.take();
      else return left;
      left = undefined;
    }
  }

  bareIdentifierOperand() {
    let depth = 0;
    while (this.text(depth) === "(") depth++;
    let distance = depth;
    const identifier = this.lexer.peek(distance++);
    if (identifier.kind !== "identifier") return;
    for (let close = 0; close < depth; close++) {
      if (this.text(distance++) !== ")") return;
    }
    return { identifier, end: this.lexer.peek(distance) };
  }

  operand(scope) {
    const operator = this.text();
    if (unary.has(operator)) {
      this.take();
      const guard = operator === "typeof" ? this.bareIdentifierOperand() : undefined;
      this.operand(scope);
      // Parsing must stop at the guard boundary. Postfix syntax such as a
      // call or member access consumes more tokens and still needs resolution.
      if (guard && this.lexer.peek() === guard.end) this.typeofGuards.add(guard.identifier);
      return;
    }
    if (this.eat("yield")) {
      if (this.lexer.peek().newline || ["", ";", "}", ")", "]", ",", ":"].includes(this.text())) return;
      this.eat("*");
      this.expression(scope, 2);
      return;
    }
    if (this.eat("new")) {
      if (this.eat(".")) this.identifier();
      else if (this.text() === "new") this.operand(scope);
      else this.postfix(scope, this.atom(scope), false);
      return this.postfix(scope);
    }
    if (this.eat("#")) {
      this.identifier();
      return;
    }
    return this.postfix(scope, this.atom(scope));
  }

  expression(scope, minimum = 1, allowIn = true) {
    let left = this.operand(scope);
    for (;;) {
      const operator = this.text();
      const rank = precedence.get(operator) ?? 0;
      if (rank < minimum || (operator === "in" && !allowIn)) return left;
      this.take();
      if (operator === "?") {
        this.expression(scope, 2);
        this.expect(":");
        this.expression(scope, 2, allowIn);
      } else {
        const rightAssociative = rank === 2 || operator === "**";
        this.expression(scope, rank + Number(!rightAssociative), allowIn);
      }
      if (operator !== "=") left = undefined;
    }
  }

  firstUndeclared() {
    while (this.text()) this.statement(this.root);
    let first;
    for (const scope of this.scopes) {
      for (const token of scope.references) {
        if ((!first || token.offset < first.offset) && !this.bindingTokens.has(token) &&
            !this.typeofGuards.has(token) && !scope.has(token.text)) {
          first = token;
        }
      }
    }
    if (first) return { name: first.text, line: this.lexer.line(first.offset) };
  }
}

export function firstUndeclaredIdentifier(source) {
  return new ModuleScopeParser(source).firstUndeclared();
}
