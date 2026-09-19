# System Monitor Dashboard

![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=flat&logo=fastapi&logoColor=white)
![psutil](https://img.shields.io/badge/psutil-6.0-06b6d4?style=flat&logo=python&logoColor=white)
![Chart.js](https://img.shields.io/badge/Chart.js-4.4-FF6384?style=flat&logo=chartdotjs&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-ready-2496ED?style=flat&logo=docker&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green?style=flat)

Real-time system monitoring dashboard built with FastAPI and Python. Displays live server metrics — CPU, RAM, disk, uptime, network I/O, and a top-process table — with auto-refreshing charts that update every 3 seconds.

Think: a self-hosted mini Datadog, built from scratch.

---

## Features

- **Live Metrics** — CPU %, RAM %, disk usage, uptime, and network I/O polled every 3 seconds
- **Real-time Charts** — rolling 3-minute history for CPU and RAM rendered with Chart.js
- **Top Processes** — sorted by CPU usage, color-coded by severity
- **Alert Banner** — appears automatically when CPU or RAM exceeds 90%
- **Color Coding** — green → yellow → orange → red thresholds on all metric cards
- **Cross-platform** — runs on Linux, macOS, and Windows
- **Docker ready** — single `docker compose up` to deploy anywhere

---

## Tech Stack

| Layer | Technology |
|---|---|
| API framework | FastAPI + Pydantic |
| System metrics | psutil |
| Charts | Chart.js 4 |
| Frontend | Vanilla HTML/CSS/JS + Jinja2 |
| Server | Uvicorn (ASGI) |
| Container | Docker / Docker Compose |

---

## Quick Start

### Local

```bash
git clone https://github.com/KirilShy/system-monitor-dashboard.git
cd system-monitor-dashboard

python -m venv .venv
# Windows:  .venv\Scripts\activate
# Mac/Linux: source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload
```

Open [http://localhost:8000](http://localhost:8000)

### Docker

```bash
docker compose up --build
```

> **Note:** On Linux, the Compose file mounts `/proc` and `/sys` read-only so psutil can report host-level metrics from inside the container. On Windows/Mac Docker Desktop, metrics reflect the VM, not the bare-metal host — this is expected.

---

## API Reference

### `GET /api/stats`

```json
{
  "cpu": 18.4,
  "ram": {
    "percent": 61.2,
    "used_gb": 9.8,
    "total_gb": 16.0
  },
  "disk": {
    "percent": 43.0,
    "used_gb": 215.3,
    "total_gb": 500.1
  },
  "uptime": "2d 5h 22m",
  "network": {
    "bytes_sent": 1540204800,
    "bytes_recv": 8830279680
  },
  "cpu_count": 8,
  "platform": "Linux",
  "hostname": "prod-server-01"
}
```

### `GET /api/processes`

Accepts an optional `limit` query parameter from `1` to `50` (default: `12`).

```json
{
  "processes": [
    { "pid": 1234, "name": "python",   "cpu_percent": 14.2, "mem_percent": 2.1, "status": "running" },
    { "pid": 5678, "name": "postgres", "cpu_percent":  3.8, "mem_percent": 4.7, "status": "sleeping" }
  ]
}
```

### `GET /api/health`

```json
{ "status": "ok", "version": "1.0.0" }
```

---

## Project Structure

```
system-monitor-dashboard/
├── app/
│   ├── main.py                   # FastAPI app, startup warmup, routing
│   ├── routes/
│   │   └── stats.py              # GET /api/stats, GET /api/processes
│   └── services/
│       └── system_stats.py       # psutil integration — CPU, RAM, disk, uptime, processes
├── templates/
│   └── index.html                # Dashboard UI (Jinja2)
├── static/
│   ├── style.css                 # Dark theme, cyan accent, responsive grid
│   └── script.js                 # 3s polling, Chart.js charts, alert logic
├── Dockerfile
├── docker-compose.yml
└── requirements.txt
```

---

## How It Works

1. FastAPI starts and calls `psutil.cpu_percent(interval=None)` once at startup to initialise the internal CPU counter
2. Every 3 seconds the browser calls `GET /api/stats` and `GET /api/processes` in parallel
3. `system_stats.py` reads from `psutil` — non-blocking CPU reading, memory snapshot, disk usage, process list
4. The frontend pushes readings into 60-item rolling arrays and calls `chart.update('none')` (no animation) for smooth real-time rendering
5. Metric cards update their color dynamically: green < 45% → yellow 45–65% → orange 65–85% → red ≥ 85%
6. If CPU or RAM crosses 90%, an alert banner appears automatically

---

## License

MIT — free to use, fork, and build on.
