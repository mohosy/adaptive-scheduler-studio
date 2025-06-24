const countInput = document.getElementById("countInput");
const quantumInput = document.getElementById("quantumInput");
const countValue = document.getElementById("countValue");
const quantumValue = document.getElementById("quantumValue");

const generateBtn = document.getElementById("generateBtn");
const algoSelect = document.getElementById("algoSelect");
const runBtn = document.getElementById("runBtn");

const processTable = document.getElementById("processTable");
const avgWait = document.getElementById("avgWait");
const avgTurn = document.getElementById("avgTurn");
const util = document.getElementById("util");

const canvas = document.getElementById("gantt");
const ctx = canvas.getContext("2d");

let processes = [];

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateWorkload() {
  const n = Number(countInput.value);
  processes = Array.from({ length: n }, (_, i) => ({
    id: `P${i + 1}`,
    arrival: randomInt(0, 8 + Math.floor(i / 3)),
    burst: randomInt(1, 10),
  })).sort((a, b) => a.arrival - b.arrival);

  renderTable();
  drawGantt([]);
  avgWait.textContent = "0";
  avgTurn.textContent = "0";
  util.textContent = "0%";
}

function renderTable() {
  processTable.innerHTML = "";
  processes.forEach((p) => {
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = `<strong>${p.id}</strong><span>Arrival: ${p.arrival}</span><span>Burst: ${p.burst}</span>`;
    processTable.appendChild(row);
  });
}

function simulateFCFS() {
  let time = 0;
  const segments = [];
  const stats = {};

  for (const p of processes) {
    if (time < p.arrival) {
      segments.push({ id: "IDLE", start: time, end: p.arrival });
      time = p.arrival;
    }

    const start = time;
    const end = time + p.burst;
    segments.push({ id: p.id, start, end });
    stats[p.id] = { wait: start - p.arrival, turn: end - p.arrival };
    time = end;
  }

  return { segments, stats, totalTime: time };
}

function simulateSJF() {
  let time = 0;
  let done = 0;
  const n = processes.length;
  const used = new Set();
  const segments = [];
  const stats = {};

  while (done < n) {
    const ready = processes
      .filter((p) => !used.has(p.id) && p.arrival <= time)
      .sort((a, b) => a.burst - b.burst || a.arrival - b.arrival);

    if (ready.length === 0) {
      time += 1;
      continue;
    }

    const p = ready[0];
    used.add(p.id);

    const start = time;
    const end = time + p.burst;
    segments.push({ id: p.id, start, end });
    stats[p.id] = { wait: start - p.arrival, turn: end - p.arrival };

    time = end;
    done += 1;
  }

  return { segments, stats, totalTime: time };
}

function simulateRR() {
  const q = Number(quantumInput.value);
  const queue = [];
  const remaining = Object.fromEntries(processes.map((p) => [p.id, p.burst]));
  const stats = {};
  const firstStart = {};
  const completion = {};
  const segments = [];

  let time = 0;
  let idx = 0;

  while (Object.values(remaining).some((v) => v > 0)) {
    while (idx < processes.length && processes[idx].arrival <= time) {
      queue.push(processes[idx]);
      idx += 1;
    }

    if (queue.length === 0) {
      if (idx < processes.length) {
        const nextArrival = processes[idx].arrival;
        segments.push({ id: "IDLE", start: time, end: nextArrival });
        time = nextArrival;
        continue;
      }
      break;
    }

    const p = queue.shift();
    if (!(p.id in firstStart)) firstStart[p.id] = time;

    const run = Math.min(q, remaining[p.id]);
    const start = time;
    const end = time + run;
    segments.push({ id: p.id, start, end });

    remaining[p.id] -= run;
    time = end;

    while (idx < processes.length && processes[idx].arrival <= time) {
      queue.push(processes[idx]);
      idx += 1;
    }

    if (remaining[p.id] > 0) {
      queue.push(p);
    } else {
      completion[p.id] = time;
    }
  }

  processes.forEach((p) => {
    const turn = completion[p.id] - p.arrival;
    const wait = turn - p.burst;
    stats[p.id] = { wait, turn };
  });

  return { segments, stats, totalTime: time };
}

function metrics(result) {
  const ids = Object.keys(result.stats);
  const wait = ids.reduce((s, id) => s + result.stats[id].wait, 0) / ids.length;
  const turn = ids.reduce((s, id) => s + result.stats[id].turn, 0) / ids.length;
  const busy = result.segments
    .filter((s) => s.id !== "IDLE")
    .reduce((sum, s) => sum + (s.end - s.start), 0);
  const utilization = result.totalTime ? (busy / result.totalTime) * 100 : 0;

  return { wait, turn, utilization };
}

function colorFor(id) {
  if (id === "IDLE") return "#4f5c80";
  const num = Number(id.slice(1)) || 1;
  const hue = (num * 39) % 360;
  return `hsl(${hue}, 74%, 63%)`;
}

function drawGantt(segments) {
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#0a1020";
  ctx.fillRect(0, 0, w, h);

  if (segments.length === 0) return;

  const maxTime = Math.max(...segments.map((s) => s.end));
  const padX = 36;
  const barY = 120;
  const barH = 72;
  const scale = (w - padX * 2) / Math.max(1, maxTime);

  segments.forEach((seg) => {
    const x = padX + seg.start * scale;
    const width = Math.max(1, (seg.end - seg.start) * scale);

    ctx.fillStyle = colorFor(seg.id);
    ctx.fillRect(x, barY, width, barH);

    ctx.strokeStyle = "rgba(255,255,255,0.2)";
    ctx.strokeRect(x, barY, width, barH);

    ctx.fillStyle = "#f6fbff";
    ctx.font = "12px monospace";
    ctx.fillText(seg.id, x + 4, barY + 22);
    ctx.fillText(String(seg.start), x, barY + barH + 18);
  });

  const last = segments[segments.length - 1];
  ctx.fillStyle = "#f6fbff";
  ctx.fillText(String(last.end), padX + last.end * scale - 5, barY + barH + 18);
}

function run() {
  if (processes.length === 0) return;

  let result;
  if (algoSelect.value === "fcfs") result = simulateFCFS();
  if (algoSelect.value === "sjf") result = simulateSJF();
  if (algoSelect.value === "rr") result = simulateRR();

  const m = metrics(result);
  avgWait.textContent = m.wait.toFixed(2);
  avgTurn.textContent = m.turn.toFixed(2);
  util.textContent = `${m.utilization.toFixed(1)}%`;

  drawGantt(result.segments);
}

function syncLabels() {
  countValue.textContent = countInput.value;
  quantumValue.textContent = quantumInput.value;
}

countInput.addEventListener("input", () => {
  syncLabels();
  generateWorkload();
});
quantumInput.addEventListener("input", syncLabels);

generateBtn.addEventListener("click", generateWorkload);
runBtn.addEventListener("click", run);

syncLabels();
generateWorkload();
