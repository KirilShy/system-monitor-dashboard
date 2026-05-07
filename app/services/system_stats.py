import platform
import time

import psutil


def get_uptime() -> str:
    secs = time.time() - psutil.boot_time()
    days = int(secs // 86400)
    hours = int((secs % 86400) // 3600)
    minutes = int((secs % 3600) // 60)
    if days > 0:
        return f"{days}d {hours}h {minutes}m"
    return f"{hours}h {minutes}m"


def get_disk() -> dict:
    for path in ["/", "C:\\"]:
        try:
            u = psutil.disk_usage(path)
            return {
                "percent": round(u.percent, 1),
                "used_gb": round(u.used / 1e9, 1),
                "total_gb": round(u.total / 1e9, 1),
            }
        except Exception:
            continue
    return {"percent": 0.0, "used_gb": 0.0, "total_gb": 0.0}


def get_stats() -> dict:
    # interval=None: non-blocking, uses time since last call
    cpu = psutil.cpu_percent(interval=None)
    mem = psutil.virtual_memory()
    net = psutil.net_io_counters()

    return {
        "cpu": round(cpu, 1),
        "ram": {
            "percent": round(mem.percent, 1),
            "used_gb": round(mem.used / 1e9, 1),
            "total_gb": round(mem.total / 1e9, 1),
        },
        "disk": get_disk(),
        "uptime": get_uptime(),
        "network": {
            "bytes_sent": net.bytes_sent,
            "bytes_recv": net.bytes_recv,
        },
        "cpu_count": psutil.cpu_count(logical=True),
        "platform": platform.system(),
        "hostname": platform.node(),
    }


def get_processes(limit: int = 12) -> list[dict]:
    procs = []
    for p in psutil.process_iter(["pid", "name", "cpu_percent", "memory_percent", "status"]):
        try:
            info = p.info
            procs.append({
                "pid": info["pid"],
                "name": (info["name"] or "unknown")[:30],
                "cpu_percent": round(info["cpu_percent"] or 0.0, 1),
                "mem_percent": round(info["memory_percent"] or 0.0, 1),
                "status": info["status"] or "unknown",
            })
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue
    procs.sort(key=lambda x: x["cpu_percent"], reverse=True)
    return procs[:limit]
