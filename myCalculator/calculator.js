// State
let expressionTokens = [];
let currentInput = "";
let lastResult = null;
let isError = false;

const exprEl = document.getElementById("expression");
const resEl = document.getElementById("result");
const keys = document.querySelectorAll(".key");

// Utility: safe rounding
function roundSmart(n, maxDigits = 12) {
  const s = Number(n).toPrecision(Math.min(maxDigits, 15));
  let num = Number(s);
  if (!Number.isFinite(num)) return n.toString();
  let fixed = num.toFixed(12);
  fixed = fixed.replace(/\.?0+$/, "");
  return fixed;
}

// Display helpers
function updateDisplay() {
  const exprText = expressionTokens.join(" ");
  exprEl.textContent = exprText;
  resEl.textContent = isError ? "Error" :
    (currentInput ? currentInput :
      (lastResult !== null ? roundSmart(lastResult) : "0"));
  resEl.classList.toggle("error", isError);
}

function clearAll() {
  expressionTokens = [];
  currentInput = "";
  lastResult = null;
  isError = false;
  updateDisplay();
}

function clearEntry() {
  if (isError) { isError = false; }
  currentInput = "";
  updateDisplay();
}

function backspace() {
  if (isError) return;
  if (currentInput.length) {
    currentInput = currentInput.slice(0, -1);
  } else if (expressionTokens.length) {
    const last = expressionTokens[expressionTokens.length - 1];
    if (/^\d+(\.\d+)?$/.test(last)) {
      currentInput = last.toString().slice(0, -1);
      expressionTokens.pop();
    } else {
      expressionTokens.pop();
    }
  }
  updateDisplay();
}

function appendDigit(d) {
  if (isError) return;
  if (currentInput === "0" && d !== ".") {
    currentInput = d;
  } else {
    currentInput += d;
  }
  updateDisplay();
}

function appendDot() {
  if (isError) return;
  if (!currentInput.includes(".")) {
    currentInput = currentInput ? currentInput + "." : "0.";
    updateDisplay();
  }
}

function negate() {
  if (isError) return;
  if (currentInput) {
    if (currentInput.startsWith("-")) currentInput = currentInput.slice(1);
    else currentInput = "-" + currentInput;
  } else {
    if (lastResult !== null) {
      lastResult = -lastResult;
    }
  }
  updateDisplay();
}

function commitCurrent() {
  if (currentInput !== "") {
    expressionTokens.push(currentInput);
    currentInput = "";
  }
}

function pushOperator(op) {
  if (isError) return;

  if (op === "%") {
    applyPercent();
    return;
  }

  if (!expressionTokens.length && !currentInput) {
    if (op === "-") {
      currentInput = "-";
      updateDisplay();
      return;
    } else {
      return;
    }
  }

  commitCurrent();

  const last = expressionTokens[expressionTokens.length - 1];
  if (["+", "-", "*", "/", "%"].includes(last)) {
    expressionTokens[expressionTokens.length - 1] = op;
  } else {
    expressionTokens.push(op);
  }
  updateDisplay();
}

function applyPercent() {
  if (isError) return;

  if (currentInput !== "") {
    const B = parseFloat(currentInput);
    if (!Number.isFinite(B)) return;

    let A = null;
    let op = null;

    if (expressionTokens.length >= 2) {
      const prevOp = expressionTokens[expressionTokens.length - 1];
      const prevNum = parseFloat(expressionTokens[expressionTokens.length - 2]);
      if (Number.isFinite(prevNum) && ["+", "-", "*", "/"].includes(prevOp)) {
        A = prevNum; op = prevOp;
      }
    }

    let transformed;
    if (A !== null && (op === "+" || op === "-")) {
      transformed = A * (B / 100);
    } else {
      transformed = B / 100;
    }

    currentInput = roundSmart(transformed);
    commitCurrent();
    updateDisplay();
    return;
  }

  if (expressionTokens.length) {
    const last = expressionTokens[expressionTokens.length - 1];
    if (!["+", "-", "*", "/", "%"].includes(last)) {
      const B = parseFloat(last);
      if (!Number.isFinite(B)) return;

      let A = null;
      let op = null;

      if (expressionTokens.length >= 3) {
        const prevOp = expressionTokens[expressionTokens.length - 2];
        const prevNum = parseFloat(expressionTokens[expressionTokens.length - 3]);
        if (Number.isFinite(prevNum) && ["+", "-", "*", "/"].includes(prevOp)) {
          A = prevNum; op = prevOp;
        }
      }

      let transformed;
      if (A !== null && (op === "+" || op === "-")) {
        transformed = A * (B / 100);
      } else {
        transformed = B / 100;
      }

      expressionTokens[expressionTokens.length - 1] = roundSmart(transformed);
      updateDisplay();
    }
  }
}

function evaluateTokens(tokens) {
  const output = [];
  const ops = [];
  const precedence = { "+": 1, "-": 1, "*": 2, "/": 2 };

  function applyOp(op) {
    if (output.length < 2) return { ok: false, error: "Malformed expression" };
    const b = Number(output.pop());
    const a = Number(output.pop());
    if (!Number.isFinite(a) || !Number.isFinite(b)) return { ok: false, error: "Invalid number" };
    let v;
    if (op === "+") v = a + b;
    else if (op === "-") v = a - b;
    else if (op === "*") v = a * b;
    else if (op === "/") {
      if (b === 0) return { ok: false, error: "Division by zero" };
      v = a / b;
    } else return { ok: false, error: "Unknown operator" };
    output.push(v);
    return { ok: true };
  }

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (["+", "-", "*", "/"].includes(t)) {
      while (ops.length && precedence[ops[ops.length - 1]] >= precedence[t]) {
        const res = applyOp(ops.pop());
        if (!res.ok) return res;
      }
      ops.push(t);
    } else {
      const n = Number(t);
      if (!Number.isFinite(n)) return { ok: false, error: "Invalid number" };
      output.push(n);
    }
  }

  while (ops.length) {
    const res = applyOp(ops.pop());
    if (!res.ok) return res;
  }

  if (output.length !== 1) return { ok: false, error: "Malformed expression" };
  const value = output[0];
  if (!Number.isFinite(value)) return { ok: false, error: "Overflow" };
  return { ok: true, value };
}

function equals() {
  if (isError) return;
  commitCurrent();

  const last = expressionTokens[expressionTokens.length - 1];
  if (["+", "-", "*", "/", "%"].includes(last)) {
    expressionTokens.pop();
  }

  if (!expressionTokens.length) {
    lastResult = lastResult !== null ? lastResult : 0;
    updateDisplay();
    return;
  }

  const res = evaluateTokens(expressionTokens);
  if (!res.ok) {
    isError = true;
    lastResult = null;
    updateDisplay();
    return;
  }

  lastResult = res.value;
  expressionTokens = [String(lastResult)];
  currentInput = "";
  updateDisplay();
}

// Keyboard support
function handleKey(e) {
  const k = e.key;
  if (/\d/.test(k)) { appendDigit(k); return; }
  if (k === ".") { appendDot(); return; }
  if (k === "+") { pushOperator("+"); return; }
  if (k === "-") { pushOperator("-"); return; }
  if (k === "*") { pushOperator("*"); return; }
  if (k === "/") { pushOperator("/"); return; }
  if (k === "%") { applyPercent(); return; }
  if (k === "Enter" || k === "=") { equals(); return; }
  if (k === "Escape") { clearAll(); return; }
  if (k === "Backspace") { backspace(); return; }
}

document.addEventListener("keydown", handleKey);

// Click handling
keys.forEach(btn => {
  btn.addEventListener("click", () => {
    const val = btn.dataset.value;
    const action = btn.dataset.action;

    if (action === "ac") { clearAll(); return; }
    if (action === "clear") { clearEntry(); return; }
    if (action === "backspace") { backspace(); return; }
    if (action === "dot") { appendDot(); return; }
    if (action === "negate") { negate(); return; }
    if (action === "equals") { equals(); return; }

    if (val !== undefined) {
      if (["+", "-", "*", "/", "%"].includes(val)) {
        pushOperator(val);
      } else {
        appendDigit(val);
      }
    }
  });
});

// Initialize display
clearAll();
