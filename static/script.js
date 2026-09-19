const POLL_MS     = 3000;
const HISTORY_LEN = 60; // 60 × 3s = 3 minutes

const labels     = new Array(HISTORY_LEN).fill('');
const cpuHistory = new Array(HISTORY_LEN).fill(null);
const ramHistory = new Array(HISTORY_LEN).fill(null);

let cpuChart, ramChart;
let pollTimer = null;
let pollInFlight = false;
let userPaused = false;

// ── Chart setup ─────────────────────────────────────────────────────────────

function makeChart(id, borderColor, bgColor, datasetLabel) {
  return new Chart(document.getElementById(id), {
    type: 'line',
    data: {
      labels: [...labels],
      datasets: [{
        label: datasetLabel,
        data: [...(id === 'cpu-chart' ? cpuHistory : ramHistory)],
        borderColor,
        borderWidth: 2,
        backgroundColor: bgColor,
        pointRadius: 0,
        tension: 0.4,
        fill: true,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'index', intersect: false },
      scales: {
        y: {
          min: 0,
          max: 100,
          grid:   { color: 'rgba(46,46,58,0.9)' },
          border: { color: 'transparent' },
          ticks:  { color: '#8888a8', callback: v => v + '%', stepSize: 25 },
        },
        x: {
          grid:   { display: false },
          border: { color: 'transparent' },
          ticks:  { color: '#8888a8', maxTicksLimit: 6, maxRotation: 0 },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#18181f',
          borderColor:      '#2e2e3a',
          borderWidth:       1,
          titleColor:       '#8888a8',
          bodyColor:        '#e4e4f0',
          callbacks: {
            label: ctx => ` ${ctx.parsed.y !== null ? ctx.parsed.y.toFixed(1) + '%' : '—'}`,
          },
        },
      },
    },
  });
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function usageColor(pct) {
  if (pct >= 85) return '#ef4444';
  if (pct >= 65) return '#f97316';
  if (pct >= 45) return '#eab308';
  return '#22c55e';
}

function formatBytes(b) {
  if (b >= 1e12) return (b / 1e12).toFixed(1) + ' TB';
  if (b >= 1e9)  return (b / 1e9).toFixed(1)  + ' GB';
  if (b >= 1e6)  return (b / 1e6).toFixed(1)  + ' MB';
  if (b >= 1e3)  return (b / 1e3).toFixed(1)  + ' KB';
  return b + ' B';
}

function nowLabel() {
  const d = new Date();
  return [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map(n => String(n).padStart(2, '0'))
    .join(':');
}

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// ── UI Updaters ───────────────────────────────────────────────────────────────

function setMetric(id, pct, detail) {
  const color = usageColor(pct);
  const valEl = document.getElementById(`${id}-value`);
  const barEl = document.getElementById(`${id}-bar`);
  const detEl = document.getElementById(`${id}-detail`);

  valEl.textContent    = pct.toFixed(1) + '%';
  valEl.style.color    = color;
  barEl.style.width    = Math.min(pct, 100) + '%';
  barEl.style.background = color;
  if (detEl && detail) detEl.textContent = detail;
}

function updateMetrics(s) {
  setMetric('cpu',  s.cpu,          `${s.cpu_count} logical cores`);
  setMetric('ram',  s.ram.percent,  `${s.ram.used_gb} / ${s.ram.total_gb} GB`);
  setMetric('disk', s.disk.percent, `${s.disk.used_gb} / ${s.disk.total_gb} GB`);

  document.getElementById('uptime-value').textContent = s.uptime;
  document.getElementById('net-sent').textContent     = formatBytes(s.network.bytes_sent);
  document.getElementById('net-recv').textContent     = formatBytes(s.network.bytes_recv);
  document.getElementById('hostname').textContent     = s.hostname;
  document.getElementById('platform').textContent     = s.platform;
}

function pushHistory(cpu, ram) {
  const label = nowLabel();
  labels.shift();     labels.push(label);
  cpuHistory.shift(); cpuHistory.push(cpu);
  ramHistory.shift(); ramHistory.push(ram);

  cpuChart.data.labels              = [...labels];
  cpuChart.data.datasets[0].data   = [...cpuHistory];
  cpuChart.update('none');

  ramChart.data.labels              = [...labels];
  ramChart.data.datasets[0].data   = [...ramHistory];
  ramChart.update('none');
}

function cpuClass(pct) {
  if (pct >= 50) return 'cpu-hi';
  if (pct >= 15) return 'cpu-med';
  return 'cpu-low';
}

function updateProcesses(procs) {
  const tbody = document.getElementById('proc-tbody');
  if (!procs.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="loading-cell">No processes found</td></tr>';
    return;
  }
  tbody.innerHTML = procs.map(p => `
    <tr>
      <td class="pid-cell">${p.pid}</td>
      <td class="name-cell">${esc(p.name)}</td>
      <td class="${cpuClass(p.cpu_percent)}">${p.cpu_percent.toFixed(1)}%</td>
      <td style="color:var(--text-muted)">${p.mem_percent.toFixed(1)}%</td>
      <td><span class="proc-status ${p.status}">${esc(p.status)}</span></td>
    </tr>
  `).join('');
}

function checkAlerts(s) {
  const banner = document.getElementById('alert-banner');
  if (s.cpu >= 90) {
    banner.textContent = `High CPU: ${s.cpu.toFixed(1)}% — check the process list below`;
    banner.hidden = false;
  } else if (s.ram.percent >= 90) {
    banner.textContent = `High RAM: ${s.ram.percent.toFixed(1)}% (${s.ram.used_gb} / ${s.ram.total_gb} GB)`;
    banner.hidden = false;
  } else {
    banner.hidden = true;
  }
}

function setOnline(online) {
  document.getElementById('status-dot').className = 'status-dot ' + (online ? 'online' : 'offline');
  if (online) {
    document.getElementById('last-update').textContent = 'Updated ' + nowLabel();
  }
}

// ── Poll ─────────────────────────────────────────────────────────────────────

async function poll() {
  if (pollInFlight || userPaused || document.hidden) return;
  pollInFlight = true;
  try {
    const [sRes, pRes] = await Promise.all([
      fetch('/api/stats'),
      fetch('/api/processes'),
    ]);
    if (!sRes.ok || !pRes.ok) throw new Error('API error');

    const [stats, procsData] = await Promise.all([sRes.json(), pRes.json()]);

    updateMetrics(stats);
    pushHistory(stats.cpu, stats.ram.percent);
    updateProcesses(procsData.processes);
    checkAlerts(stats);
    setOnline(true);
  } catch {
    setOnline(false);
  } finally {
    pollInFlight = false;
    schedulePoll();
  }
}

function schedulePoll() {
  clearTimeout(pollTimer);
  if (!userPaused && !document.hidden) {
    pollTimer = setTimeout(poll, POLL_MS);
  }
}

function setPaused(paused) {
  userPaused = paused;
  const button = document.getElementById('poll-toggle');
  const dot = document.getElementById('status-dot');
  button.textContent = paused ? 'Resume' : 'Pause';
  button.setAttribute('aria-pressed', String(paused));
  dot.className = paused ? 'status-dot paused' : 'status-dot';
  document.getElementById('last-update').textContent = paused ? 'Paused' : 'Resuming...';
  clearTimeout(pollTimer);
  if (!paused) poll();
}

// ── Init ─────────────────────────────────────────────────────────────────────

cpuChart = makeChart('cpu-chart', '#06b6d4', 'rgba(6,182,212,0.1)',  'CPU %');
ramChart = makeChart('ram-chart', '#8b5cf6', 'rgba(139,92,246,0.1)', 'RAM %');

poll();
document.getElementById('poll-toggle').addEventListener('click', () => setPaused(!userPaused));
document.addEventListener('visibilitychange', () => {
  clearTimeout(pollTimer);
  if (!document.hidden && !userPaused) poll();
});
