/**
 * Safe arithmetic expression evaluator using the Shunting-yard algorithm.
 * Never uses eval() or new Function() so it strictly complies with Extension MV3 CSP.
 */

export interface MathResult {
  expression: string;
  value: number;
  formatted: string;
}

type Token =
  | { type: "number"; value: number }
  | { type: "op"; value: "+" | "-" | "*" | "/" | "%" | "^" | "u-" }
  | { type: "lparen" }
  | { type: "rparen" };

const PRECEDENCE: Record<string, number> = {
  "+": 1,
  "-": 1,
  "*": 2,
  "/": 2,
  "%": 2,
  "^": 3,
  "u-": 4,
};

const RIGHT_ASSOC = new Set(["^", "u-"]);

function normalizeExpression(raw: string): string {
  return raw
    .trim()
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/[−–]/g, "-")
    .replace(/（/g, "(")
    .replace(/）/g, ")")
    .replace(/=/g, "")
    .trim();
}

function tokenize(expr: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = "";
      let dotCount = 0;
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        if (expr[i] === ".") dotCount++;
        if (dotCount > 1) return null;
        numStr += expr[i++];
      }
      if (numStr === ".") return null;
      const value = Number(numStr);
      if (!Number.isFinite(value)) return null;
      tokens.push({ type: "number", value });
      continue;
    }

    if (ch === "(") {
      tokens.push({ type: "lparen" });
      i++;
      continue;
    }

    if (ch === ")") {
      tokens.push({ type: "rparen" });
      i++;
      continue;
    }

    if (ch === "+" || ch === "-" || ch === "*" || ch === "/" || ch === "%" || ch === "^") {
      const prev = tokens[tokens.length - 1];
      const isUnaryPosition = !prev || prev.type === "op" || prev.type === "lparen";
      if (isUnaryPosition) {
        if (ch === "-") {
          tokens.push({ type: "op", value: "u-" });
          i++;
          continue;
        }
        if (ch === "+") {
          i++;
          continue;
        }
        return null;
      }
      tokens.push({ type: "op", value: ch });
      i++;
      continue;
    }

    return null;
  }

  return tokens.length > 0 ? tokens : null;
}

function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return "";
  // Strip floating-point representation noise (e.g. 0.1 + 0.2 = 0.30000000000000004)
  const rounded = Number(n.toPrecision(12));
  if (Math.abs(rounded) >= 1e15 || (rounded !== 0 && Math.abs(rounded) < 1e-9)) {
    return rounded.toExponential(6).replace(/\.?0+e/, "e");
  }
  return rounded.toString();
}

export function evaluateMathExpression(raw: string): MathResult | null {
  const expr = normalizeExpression(raw);
  if (!expr) return null;

  // Must contain at least one binary operator so plain numbers like "2026" aren't treated as calculations
  const tokens = tokenize(expr);
  if (!tokens) return null;

  const hasBinaryOp = tokens.some(t => t.type === "op" && t.value !== "u-");
  const numberCount = tokens.filter(t => t.type === "number").length;
  if (!hasBinaryOp || numberCount < 2) return null;

  // Shunting-yard to RPN
  const output: Token[] = [];
  const ops: Token[] = [];

  for (const tok of tokens) {
    if (tok.type === "number") {
      output.push(tok);
    } else if (tok.type === "op") {
      while (ops.length > 0) {
        const top = ops[ops.length - 1];
        if (top.type !== "op") break;
        const pTop = PRECEDENCE[top.value];
        const pCur = PRECEDENCE[tok.value];
        if (pTop > pCur || (pTop === pCur && !RIGHT_ASSOC.has(tok.value))) {
          output.push(ops.pop()!);
        } else {
          break;
        }
      }
      ops.push(tok);
    } else if (tok.type === "lparen") {
      ops.push(tok);
    } else if (tok.type === "rparen") {
      let matched = false;
      while (ops.length > 0) {
        const popped = ops.pop()!;
        if (popped.type === "lparen") {
          matched = true;
          break;
        }
        output.push(popped);
      }
      if (!matched) return null;
    }
  }

  while (ops.length > 0) {
    const popped = ops.pop()!;
    if (popped.type === "lparen" || popped.type === "rparen") return null;
    output.push(popped);
  }

  // Evaluate RPN
  const stack: number[] = [];
  for (const tok of output) {
    if (tok.type === "number") {
      stack.push(tok.value);
      continue;
    }
    if (tok.type !== "op") return null;

    if (tok.value === "u-") {
      if (stack.length < 1) return null;
      stack.push(-stack.pop()!);
      continue;
    }

    if (stack.length < 2) return null;
    const b = stack.pop()!;
    const a = stack.pop()!;
    let res: number;

    switch (tok.value) {
      case "+":
        res = a + b;
        break;
      case "-":
        res = a - b;
        break;
      case "*":
        res = a * b;
        break;
      case "/":
        if (b === 0) return null;
        res = a / b;
        break;
      case "%":
        if (b === 0) return null;
        res = a % b;
        break;
      case "^":
        res = Math.pow(a, b);
        break;
    }

    if (!Number.isFinite(res)) return null;
    stack.push(res);
  }

  if (stack.length !== 1) return null;
  const value = Number(stack[0].toPrecision(12));
  const formatted = formatNumber(value);
  if (!formatted) return null;

  return {
    expression: expr,
    value,
    formatted,
  };
}
