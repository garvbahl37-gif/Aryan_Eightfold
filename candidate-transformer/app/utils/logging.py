"""A tiny, dependency-light pipeline logger.

The pipeline emits human-readable, stage-tagged log lines (the "[CSV Adapter]
Loaded 1 candidate" style required by the spec). We deliberately keep this
in-house rather than reaching for the global logging singleton so that:

* logs are *captured per run* and can be returned in the processing report, and
* tests can assert on emitted lines without fighting global handler state.

`rich` is used opportunistically for colour when available, but the logger
degrades gracefully to plain ``print`` so the engine never hard-depends on it.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum
from typing import Optional

try:  # optional pretty output
    from rich.console import Console

    _CONSOLE: Optional["Console"] = Console()
except Exception:  # pragma: no cover - rich is optional
    _CONSOLE = None


class LogLevel(str, Enum):
    DEBUG = "DEBUG"
    INFO = "INFO"
    WARNING = "WARNING"
    ERROR = "ERROR"


_LEVEL_ORDER = {LogLevel.DEBUG: 10, LogLevel.INFO: 20, LogLevel.WARNING: 30, LogLevel.ERROR: 40}
_LEVEL_STYLE = {
    LogLevel.DEBUG: "dim",
    LogLevel.INFO: "cyan",
    LogLevel.WARNING: "yellow",
    LogLevel.ERROR: "bold red",
}


@dataclass
class LogRecord:
    stage: str
    message: str
    level: LogLevel

    def render(self) -> str:
        return f"[{self.stage}] {self.message}"


@dataclass
class PipelineLogger:
    """Collects stage-tagged records and optionally echoes them live."""

    echo: bool = True
    min_level: LogLevel = LogLevel.INFO
    records: list[LogRecord] = field(default_factory=list)

    def log(self, stage: str, message: str, level: LogLevel = LogLevel.INFO) -> None:
        record = LogRecord(stage=stage, message=message, level=level)
        self.records.append(record)
        if self.echo and _LEVEL_ORDER[level] >= _LEVEL_ORDER[self.min_level]:
            self._emit(record)

    # convenience wrappers ----------------------------------------------------
    def debug(self, stage: str, message: str) -> None:
        self.log(stage, message, LogLevel.DEBUG)

    def info(self, stage: str, message: str) -> None:
        self.log(stage, message, LogLevel.INFO)

    def warning(self, stage: str, message: str) -> None:
        self.log(stage, message, LogLevel.WARNING)

    def error(self, stage: str, message: str) -> None:
        self.log(stage, message, LogLevel.ERROR)

    # ------------------------------------------------------------------------
    def _emit(self, record: LogRecord) -> None:
        if _CONSOLE is not None:
            style = _LEVEL_STYLE[record.level]
            _CONSOLE.print(f"[bold]\\[{record.stage}][/bold] [{style}]{record.message}[/{style}]")
        else:  # pragma: no cover - exercised only without rich
            print(record.render())

    def lines(self, level: Optional[LogLevel] = None) -> list[str]:
        if level is None:
            return [r.render() for r in self.records]
        return [r.render() for r in self.records if r.level == level]

    @property
    def warnings(self) -> list[str]:
        return self.lines(LogLevel.WARNING)
