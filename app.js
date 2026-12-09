const SEALED_BOX = 25;
const ACTIVE_INDICES = 15;

let lines = ["", ""];
let activeIdx = 0;
let scanIdx = 0;
let decimalPos = -1;

class ElementStrokeGrid {
  constructor(canvasId, padId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext("2d");
    this.pad = document.getElementById(padId);

    this.cellSize = 18;
    this.isStroking = false;
    this.lastX = 0;
    this.lastY = 0;
    this.speed = 0;
    this.lost = false;
    this.raf = 0;

    window.addEventListener("resize", () => this.resize());
    window.addEventListener("blur", () => { this.lost = true; cancelAnimationFrame(this.raf); this.raf = 0; });
    window.addEventListener("focus", () => { this.lost = false; this.request(); });

    this.pad.addEventListener("pointerdown", (e) => {
      this.isStroking = true;
      const r = this.pad.getBoundingClientRect();
      this.lastX = e.clientX - r.left;
      this.lastY = e.clientY - r.top;
    });

    window.addEventListener("pointerup", () => {
      this.isStroking = false;
    });

    this.pad.addEventListener("pointermove", (e) => {
      const r = this.pad.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const dx = x - this.lastX;
      const dy = y - this.lastY;
      const dist = Math.hypot(dx, dy);

      if (dist > 2) {
        this.speed = Math.min(1, this.speed * 0.68 + (dist / 36) * 0.52);

        if (this.isStroking && dist > 14) {
          this.handleStrokeDirection(dx, dy);
          this.lastX = x;
          this.lastY = y;
        } else if (!this.isStroking) {
          this.lastX = x;
          this.lastY = y;
        }
      }
    });

    this.resize();
    this.request();
  }

  handleStrokeDirection(dx, dy) {
    const dirEl = document.getElementById("dirReadout");
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0) {
        scanIdx = (scanIdx + 1) % ACTIVE_INDICES;
        dirEl.textContent = `STROKE: RIGHT → (IDX ${scanIdx})`;
      } else {
        scanIdx = (scanIdx - 1 + ACTIVE_INDICES) % ACTIVE_INDICES;
        dirEl.textContent = `STROKE: LEFT ← (IDX ${scanIdx})`;
      }
    } else {
      if (dy < 0) {
        dirEl.textContent = "STROKE: UP ↑ (UPPER SEQUENCE)";
        stepCascadeUp();
      } else {
        dirEl.textContent = "STROKE: DOWN ↓ (LOWER DISTANCE)";
        swapLinesDown();
      }
    }
    render();
    compute();
  }

  resize() {
    const r = this.pad.getBoundingClientRect();
    this.width = r.width;
    this.height = r.height;
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.cols = Math.floor(this.width / this.cellSize);
    this.rows = Math.floor(this.height / this.cellSize);
  }

  request() {
    if (this.lost || this.raf) return;
    const loop = () => {
      if (this.lost) return;
      this.speed *= 0.93;
      this.updateSpeedLabel();
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  updateSpeedLabel() {
    const label = document.getElementById("speedReadout");
    if (this.speed > 0.78) {
      label.textContent = "STATE: SUNSHINE (#FFFFFF / #FFD30A)";
      label.style.color = "#FFFFFF";
    } else if (this.speed > 0.52) {
      label.textContent = "STATE: ORANGE (#FF4E00)";
      label.style.color = "#FF4E00";
    } else if (this.speed > 0.25) {
      label.textContent = "STATE: WATER (#1A88FF)";
      label.style.color = "#1A88FF";
    } else {
      label.textContent = "STATE: LEAF (#23EA57)";
      label.style.color = "#23EA57";
    }
  }

  draw() {
    const { ctx, width, height, cols, rows, cellSize, speed } = this;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, width, height);

    ctx.font = "12px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (let r = 0; r < rows; r++) {
      const y = r * cellSize + cellSize / 2;
      for (let c = 0; c < cols; c++) {
        const x = c * cellSize + cellSize / 2;
        const isFocusCol = (c % ACTIVE_INDICES) === scanIdx;

        // Dark substrate dot backing (#191F1B / #093059 / #591B00 / #665404)
        if (isFocusCol) {
          ctx.fillStyle = speed > 0.75 ? "#665404" : "#591B00";
          ctx.fillRect(x - 6, y - 6, 12, 12);
        }

        // Foreground glyph transitions across Green -> Water -> Orange -> Sunshine
        if (speed > 0.78) {
          ctx.fillStyle = isFocusCol ? "#FFFFFF" : "#FFD30A";
          ctx.fillText(isFocusCol ? ":" : ".", x, y);
        } else if (speed > 0.52) {
          ctx.fillStyle = isFocusCol ? "#FFD30A" : "#FF4E00";
          ctx.fillText(isFocusCol ? "." : "·", x, y);
        } else if (speed > 0.25) {
          ctx.fillStyle = isFocusCol ? "#DCEDE5" : "#1A88FF";
          ctx.fillText(isFocusCol ? "." : "·", x, y);
        } else {
          ctx.fillStyle = isFocusCol ? "#FF4E00" : "#23EA57";
          ctx.fillText(isFocusCol ? "." : "·", x, y);
        }
      }
    }
  }
}

function press(digit) {
  if (lines[activeIdx].length >= ACTIVE_INDICES) return;
  lines[activeIdx] += digit;
  scanIdx = Math.min(lines[activeIdx].length - 1, ACTIVE_INDICES - 1);
  render();
  compute();
}

function insertDecimalPoint() {
  decimalPos = scanIdx;
  render();
}

function clearActive() {
  lines[activeIdx] = "";
  decimalPos = -1;
  render();
  compute();
}

function stepCascadeUp() {
  compute();
  const upper = document.getElementById("topOut").textContent.slice(0, ACTIVE_INDICES).replace(/0+$/, "");
  const lower = document.getElementById("btmOut").textContent.slice(0, ACTIVE_INDICES).replace(/0+$/, "");
  lines = [upper, lower];
}

function swapLinesDown() {
  const temp = lines[0];
  lines[0] = lines[1];
  lines[1] = temp;
}

function getSealedString(raw) {
  return raw.slice(0, ACTIVE_INDICES).padEnd(ACTIVE_INDICES, "0") + "0".repeat(SEALED_BOX - ACTIVE_INDICES);
}

function buildDigitNodes(str25, baseClass) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < SEALED_BOX; i++) {
    const span = document.createElement("span");
    span.className = i >= ACTIVE_INDICES ? "sealed" : baseClass;
    span.textContent = str25[i];
    frag.appendChild(span);

    if (i === decimalPos && i < ACTIVE_INDICES) {
      const dot = document.createElement("span");
      dot.className = "decimal-pt";
      dot.textContent = ".";
      frag.appendChild(dot);
    }
  }
  return frag;
}

function render() {
  const container = document.getElementById("stackContainer");
  container.replaceChildren();

  lines.forEach((raw, idx) => {
    const row = document.createElement("div");
    row.className = idx === activeIdx ? "row row-active-line" : "row";
    row.onclick = () => { activeIdx = idx; render(); };

    const digits = document.createElement("span");
    digits.className = "digits";
    digits.appendChild(buildDigitNodes(getSealedString(raw), idx === 0 ? "num-green" : "num-water"));

    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = idx === activeIdx ? `L${idx + 1} [ACTIVE]` : `L${idx + 1}`;

    row.append(digits, tag);
    container.appendChild(row);
  });
}

function compute() {
  const sealed = lines.map(getSealedString);
  let carry = "";
  let upper = "";
  let lower = "";

  for (let col = 0; col < SEALED_BOX; col++) {
    const d1 = parseInt(sealed[0][col], 10);
    const d2 = parseInt(sealed[1][col], 10);
    const sum = d1 + d2;
    upper += (sum % 10).toString();
    carry += sum >= 10 ? "1" : " ";
    lower += Math.abs(d1 - d2).toString();
  }

  document.getElementById("carryOut").replaceChildren(buildDigitNodes(carry, "num-sun"));
  document.getElementById("topOut").replaceChildren(buildDigitNodes(upper, "num-green"));
  document.getElementById("btmOut").replaceChildren(buildDigitNodes(lower, "num-orange"));
}

const elementGrid = new ElementStrokeGrid("strokeGridCanvas", "strokePad");
document.addEventListener("DOMContentLoaded", () => {
  // Bind all keypad buttons (0-9, ., CLR) cleanly via data/text lookup
  document.querySelectorAll(".num-grid button").forEach((btn) => {
    const label = btn.textContent.trim();
    btn.removeAttribute("onclick");

    btn.addEventListener("click", () => {
      if (label >= "0" && label <= "9") {
        press(label);
      } else if (label === ".") {
        insertDecimalPoint();
      } else if (label === "CLR") {
        clearActive();
      }
    });
  });
// Single unified input router for keypad clicks + physical keyboard / numpad
function handleInput(key) {
  if (key >= "0" && key <= "9") {
    press(key);
  } else if (key === "." || key === "Decimal") {
    insertDecimalPoint();
  } else if (key === "CLR" || key === "Escape" || key === "Delete") {
    clearActive();
  } else if (key === "Backspace") {
    lines[activeIdx] = lines[activeIdx].slice(0, -1);
    render();
    compute();
  } else if (key === "ArrowUp" || key === "ArrowDown") {
    activeIdx = (activeIdx + 1) % lines.length;
    render();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  // 1. Treat the entire keypad container as ONE single click listener
  const numGrid = document.querySelector(".num-grid");
  if (numGrid) {
    numGrid.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      handleInput(btn.textContent.trim());
    });
  }

  // 2. Capture physical keyboard & Numpad keys (0-9, ., Backspace, Esc, Arrows)
  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
    if ((e.key >= "0" && e.key <= "9") || ["Decimal", ".", "Backspace", "Delete", "Escape", "ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      handleInput(e.key);
    }
  });

  // 3. Initialize grid and register once DOM is ready
  const elementGrid = new ElementStrokeGrid("strokeGridCanvas", "strokePad");
  render();
  compute();
});

render();
compute();
