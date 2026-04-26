from __future__ import annotations

import time
from typing import TypedDict

import psutil


class CpuMetrics(TypedDict):
    percent: float
    cores: int


class MemoryMetrics(TypedDict):
    total: int
    used: int
    percent: float


class DiskMetrics(TypedDict):
    total: int
    used: int
    percent: float


class SystemMetrics(TypedDict):
    cpu: CpuMetrics
    memory: MemoryMetrics
    disk: DiskMetrics
    uptime_seconds: int


def get_system_metrics() -> SystemMetrics:
    cpu_percent = psutil.cpu_percent(interval=0.1)
    cpu_cores = psutil.cpu_count() or 0

    memory = psutil.virtual_memory()
    disk = psutil.disk_usage("/")

    uptime_seconds = max(int(time.time() - psutil.boot_time()), 0)

    return {
        "cpu": {
            "percent": float(cpu_percent),
            "cores": int(cpu_cores),
        },
        "memory": {
            "total": int(memory.total),
            "used": int(memory.used),
            "percent": float(memory.percent),
        },
        "disk": {
            "total": int(disk.total),
            "used": int(disk.used),
            "percent": float(disk.percent),
        },
        "uptime_seconds": uptime_seconds,
    }
