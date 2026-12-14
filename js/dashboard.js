const user = JSON.parse(localStorage.getItem('sp_session') || 'null');
if (!user) location.href = 'index.html';

/* ---------- Sample data ----------
   Generated from the roll number so each student sees different numbers.
   Replace this block with data from your own backend/API. */
const SUBJECTS = ['Mathematics', 'Physics', 'Chemistry', 'English', 'Computer Science'];
const SHORT = ['Maths', 'Phy', 'Chem', 'Eng', 'CS'];
let seed = [...user.roll].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const attendance = SUBJECTS.map((s, i) => { const held = 40 + Math.floor(rnd() * 11); return { s, short: SHORT[i], held, att: Math.round(held * (0.62 + rnd() * 0.35)) }; });
const exams = ['Mid-term 1', 'Mid-term 2', 'Model exam'].map(n => ({ n, marks: SUBJECTS.map(() => Math.round(45 + rnd() * 50)) }));
const tests = ['Class test 1', 'Class test 2', 'Class test 3'].map(n => ({ n, marks: SUBJECTS.map(() => Math.round(10 + rnd() * 15)) }));
const timetable = {
  Monday: [0, 1, 4, 'brk', 2, 3, 1], Tuesday: [2, 0, 3, 'brk', 4, 1, 0],
  Wednesday: [1, 4, 0, 'brk', 3, 2, 4], Thursday: [3, 2, 1, 'brk', 0, 4, 2], Friday: [4, 3, 2, 'brk', 1, 0, 3]
};
const PERIODS = ['9:00-9:50', '9:50-10:40', '10:40-11:30', '11:30-12:10', '12:10-1:00', '1:00-1:50', '1:50-2:40'];

/* ---------- Calculations ---------- */
const sum = a => a.reduce((x, y) => x + y, 0);
const pct = (a, b) => Math.round(a / b * 1000) / 10;
const totalHeld = sum(attendance.map(a => a.held)), totalAtt = sum(attendance.map(a => a.att));
const overall = pct(totalAtt, totalHeld);
const examAvg = pct(sum(exams.flatMap(e => e.marks)), exams.length * SUBJECTS.length * 100);
const testAvg = pct(sum(tests.flatMap(e => e.marks)), tests.length * SUBJECTS.length * 25);
const low = attendance.filter(a => pct(a.att, a.held) < 75).length;
const col = p => p >= 75 ? '#2f8f6b' : '#d9534f';

/* ---------- Canvas charts (no libraries) ---------- */
function setup(c) {
  const d = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
  c.width = w * d; c.height = h * d;
  const x = c.getContext('2d'); x.scale(d, d); x.font = '13px Segoe UI, Arial'; return [x, w, h];
}
function pie(id, slices, centerText) {
  const [x, w, h] = setup(document.getElementById(id));
  const r = Math.min(w, h - 30) / 2 - 8, cx = w / 2, cy = (h - 30) / 2 + 8, total = sum(slices.map(s => s.v));
  let a = -Math.PI / 2;
  slices.forEach(s => { const e = a + s.v / total * Math.PI * 2; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, r, a, e); x.fillStyle = s.c; x.fill(); a = e; });
  x.beginPath(); x.arc(cx, cy, r * .58, 0, 7); x.fillStyle = '#fff'; x.fill();
  x.fillStyle = '#1d2b4f'; x.textAlign = 'center'; x.font = 'bold 26px Segoe UI, Arial'; x.fillText(centerText, cx, cy + 9);
  x.font = '13px Segoe UI, Arial'; let lx = w / 2 - slices.length * 55;
  slices.forEach(s => { x.fillStyle = s.c; x.fillRect(lx, h - 16, 12, 12); x.fillStyle = '#1d2b4f'; x.textAlign = 'left'; x.fillText(`${s.l} (${s.v})`, lx + 18, h - 5); lx += 120; });
}
function bars(id, labels, series, max) {
  const [x, w, h] = setup(document.getElementById(id));
  const L = 34, B = 26, T = series.length > 1 ? 26 : 10, ph = h - B - T, pw = w - L - 6, gw = pw / labels.length;
  x.textAlign = 'right'; x.strokeStyle = '#e1e4ea'; x.fillStyle = '#68728a';
  for (let i = 0; i <= 4; i++) { const y = T + ph - ph * i / 4; x.beginPath(); x.moveTo(L, y); x.lineTo(w, y); x.stroke(); x.fillText(Math.round(max * i / 4), L - 6, y + 4); }
  const bw = Math.min(34, gw * .7 / series.length);
  labels.forEach((lb, i) => {
    x.textAlign = 'center'; x.fillStyle = '#1d2b4f'; x.fillText(lb, L + gw * i + gw / 2, h - 8);
    series.forEach((s, j) => {
      const v = s.vals[i], bh = ph * v / max, bx = L + gw * i + gw / 2 - bw * series.length / 2 + bw * j;
      x.fillStyle = s.color ? s.color : s.colorFn(v); x.fillRect(bx + 1, T + ph - bh, bw - 2, bh);
      if (series.length === 1) { x.fillStyle = '#1d2b4f'; x.fillText(v + (max === 100 ? '%' : ''), bx + bw / 2, T + ph - bh - 5); }
    });
  });
  if (series.length > 1) series.forEach((s, j) => { const lx = L + j * 110; x.fillStyle = s.color; x.fillRect(lx, 4, 12, 12); x.fillStyle = '#1d2b4f'; x.textAlign = 'left'; x.fillText(s.name, lx + 17, 15); });
}

/* ---------- Views ---------- */
const PAL = ['#1d2b4f', '#f0a500', '#2f8f6b'];
const marksTable = (rows, max) => `<div class="tbl-wrap"><table><tr><th>Subject</th>${rows.map(r => `<th>${r.n}</th>`).join('')}<th>Average</th></tr>` +
  SUBJECTS.map((s, i) => `<tr><td>${s}</td>${rows.map(r => `<td>${r.marks[i]} / ${max}</td>`).join('')}<td><b>${pct(sum(rows.map(r => r.marks[i])), rows.length * max)}%</b></td></tr>`).join('') + '</table></div>';
const marksChart = (id, rows, max) => () => bars(id, SHORT, rows.map((r, i) => ({ name: r.n, color: PAL[i], vals: r.marks })), max);

const views = {
  overview: { title: 'Dashboard', html: () => `
    <div class="stats">
      <div class="stat"><b>${overall}%</b><small>Overall attendance</small></div>
      <div class="stat"><b>${examAvg}%</b><small>Exam average</small></div>
      <div class="stat"><b>${testAvg}%</b><small>Class test average</small></div>
      <div class="stat"><b>${low}</b><small>Subjects below 75%</small></div>
    </div>
    <div class="grid">
      <div class="card"><h3>Overall attendance</h3><canvas id="c1" style="height:280px"></canvas></div>
      <div class="card"><h3>Attendance by subject</h3><canvas id="c2" style="height:280px"></canvas></div>
      <div class="card"><h3>Exam marks by subject</h3><canvas id="c3" style="height:280px"></canvas></div>
    </div>`,
    draw() {
      pie('c1', [{ l: 'Present', v: totalAtt, c: '#2f8f6b' }, { l: 'Absent', v: totalHeld - totalAtt, c: '#d9534f' }], overall + '%');
      bars('c2', SHORT, [{ colorFn: col, vals: attendance.map(a => Math.round(pct(a.att, a.held))) }], 100);
      marksChart('c3', exams, 100)();
    } },
  attendance: { title: 'Attendance', html: () => `
    <div class="grid" style="margin-bottom:20px"><div class="card"><h3>Present vs absent</h3><canvas id="c1" style="height:260px"></canvas></div>
    <div class="card"><h3>Subject-wise percentage</h3><canvas id="c2" style="height:260px"></canvas></div></div>
    <div class="card"><h3>Subject details</h3><div class="tbl-wrap"><table><tr><th>Subject</th><th>Classes held</th><th>Attended</th><th>Percentage</th><th></th><th>Status</th></tr>` +
    attendance.map(a => { const p = pct(a.att, a.held); return `<tr><td>${a.s}</td><td>${a.held}</td><td>${a.att}</td><td><b>${p}%</b></td><td><div class="bar"><i style="width:${p}%;background:${col(p)}"></i></div></td><td><span class="pill ${p >= 75 ? 'ok' : 'bad'}">${p >= 75 ? 'Good' : 'Low'}</span></td></tr>`; }).join('') + `</table></div></div>`,
    draw() {
      pie('c1', [{ l: 'Present', v: totalAtt, c: '#2f8f6b' }, { l: 'Absent', v: totalHeld - totalAtt, c: '#d9534f' }], overall + '%');
      bars('c2', SHORT, [{ colorFn: col, vals: attendance.map(a => Math.round(pct(a.att, a.held))) }], 100);
    } },
  exams: { title: 'Exam marks', html: () => `<div class="card"><h3>Marks (out of 100)</h3><canvas id="c1" style="height:280px"></canvas></div><div class="card">${marksTable(exams, 100)}</div>`, draw: marksChart('c1', exams, 100) },
  tests: { title: 'Class tests', html: () => `<div class="card"><h3>Marks (out of 25)</h3><canvas id="c1" style="height:280px"></canvas></div><div class="card">${marksTable(tests, 25)}</div>`, draw: marksChart('c1', tests, 25) },
  timetable: { title: 'Timetable', html: () => `<div class="card"><div class="tbl-wrap"><table class="tt"><tr><th>Day</th>${PERIODS.map(p => `<th>${p}</th>`).join('')}</tr>` +
    Object.entries(timetable).map(([d, r]) => `<tr><td><b>${d}</b></td>${r.map(v => v === 'brk' ? '<td class="brk">Break</td>' : `<td>${SUBJECTS[v]}</td>`).join('')}</tr>`).join('') + '</table></div></div>' }
};

let current = 'overview';
function show(name) {
  current = name; const v = views[name];
  document.getElementById('title').textContent = v.title;
  document.getElementById('view').innerHTML = v.html();
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('active', b.dataset.view === name));
  document.getElementById('sidebar').classList.remove('open');
  if (v.draw) v.draw();
}
document.getElementById('nav').addEventListener('click', e => { if (e.target.dataset.view) show(e.target.dataset.view); });
document.getElementById('menuBtn').onclick = () => document.getElementById('sidebar').classList.toggle('open');
document.getElementById('logout').onclick = () => { localStorage.removeItem('sp_session'); location.href = 'index.html'; };
window.addEventListener('resize', () => { const v = views[current]; if (v.draw) v.draw(); });
document.getElementById('who').textContent = `${user.name} · Roll ${user.roll} · ${user.cls}`;
show('overview');
