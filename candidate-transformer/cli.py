"""Command-line interface for the candidate transformer.

    python cli.py transform \
        --resume sample_inputs/resume.pdf \
        --csv sample_inputs/recruiter.csv \
        --config configs/recruiter_view.json \
        --output outputs/priya.json

The CLI is a thin presentation layer: it collects inputs, runs the pipeline, and
renders a pretty summary. All real work lives in :mod:`app`.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Optional

import typer

from app.adapters.registry import detect_adapter
from app.models.provenance import SourceType
from app.pipeline.pipeline import InputSpec, Pipeline
from app.pipeline.serialization import outcome_to_document
from app.projection.config_engine import load_config
from app.utils.logging import LogLevel, PipelineLogger

try:
    from rich.console import Console
    from rich.table import Table

    console: Optional[Console] = Console()
except Exception:  # pragma: no cover
    console = None

app = typer.Typer(add_completion=False, help="Multi-source candidate data transformer.")


def _echo(msg: str) -> None:
    if console:
        console.print(msg)
    else:  # pragma: no cover
        typer.echo(msg)


@app.command()
def transform(
    resume: Optional[Path] = typer.Option(None, help="Resume PDF/TXT path."),
    csv: Optional[Path] = typer.Option(None, help="Recruiter CSV path."),
    ats: Optional[Path] = typer.Option(None, help="ATS JSON path."),
    github: Optional[Path] = typer.Option(None, help="GitHub profile JSON path."),
    notes: Optional[Path] = typer.Option(None, help="Recruiter notes TXT path."),
    source: list[Path] = typer.Option(
        [], "--source", "-s", help="Auto-detected source file(s); repeatable."
    ),
    config: Path = typer.Option(..., "--config", "-c", help="Projection config JSON."),
    output: Optional[Path] = typer.Option(None, "--output", "-o", help="Output JSON path."),
    region: str = typer.Option("IN", help="Default region for phone normalization."),
    reports: bool = typer.Option(True, help="Embed validation + processing reports."),
    verbose: bool = typer.Option(False, "--verbose", "-v", help="Echo pipeline logs."),
) -> None:
    """Transform one candidate from multiple sources into a projected record."""

    inputs: list[InputSpec] = []
    for path, stype in (
        (resume, SourceType.RESUME),
        (csv, SourceType.RECRUITER_CSV),
        (ats, SourceType.ATS_JSON),
        (github, SourceType.GITHUB),
        (notes, SourceType.RECRUITER_NOTES),
    ):
        if path is not None:
            inputs.append(InputSpec(path=path, source_type=stype))
    for path in source:  # auto-detected inputs
        inputs.append(InputSpec(path=path, source_type=None))

    if not inputs:
        _echo("[bold red]No inputs provided.[/bold red] Use --resume/--csv/... or --source.")
        raise typer.Exit(code=2)

    cfg = load_config(config)
    logger = PipelineLogger(echo=verbose, min_level=LogLevel.DEBUG if verbose else LogLevel.INFO)
    result = Pipeline(cfg, logger=logger, default_region=region).run(inputs)

    if not result.outcomes:
        _echo("[bold red]Pipeline produced no candidates.[/bold red]")
        raise typer.Exit(code=1)

    for outcome in result.outcomes:
        _render_summary(outcome)

    primary = result.primary
    assert primary is not None
    document = outcome_to_document(primary, include_reports=reports)
    payload = json.dumps(document, indent=2, ensure_ascii=False)

    if output:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(payload, encoding="utf-8")
        _echo(f"\n[bold green]Wrote[/bold green] {output}")
    else:
        _echo("\n[bold]Result:[/bold]")
        _echo(payload)


def _render_summary(outcome) -> None:
    rep = outcome.report
    if console is None:  # pragma: no cover
        typer.echo(f"{rep.candidate_id}: confidence={rep.average_confidence:.2f}")
        return

    table = Table(title=f"Candidate {rep.candidate_id}", show_header=True, header_style="bold cyan")
    table.add_column("Metric")
    table.add_column("Value", overflow="fold")
    table.add_row("Sources processed", ", ".join(rep.sources_processed) or "-")
    if rep.sources_failed:
        table.add_row("Sources failed", ", ".join(rep.sources_failed))
    table.add_row("Merged field-values", str(rep.merged_field_count))
    table.add_row("Duplicates removed", str(rep.duplicates_removed))
    table.add_row("Conflicts", str(len(rep.conflicts)))
    table.add_row("Average confidence", f"{rep.average_confidence:.3f}")
    table.add_row("Validation", "valid [OK]" if outcome.validation.ok else "INVALID [FAIL]")
    table.add_row("Total time", f"{rep.total_seconds * 1000:.1f} ms")
    console.print(table)

    if rep.conflicts:
        ctable = Table(title="Conflict resolution", header_style="bold yellow")
        ctable.add_column("Field")
        ctable.add_column("Chosen")
        ctable.add_column("Source")
        ctable.add_column("Explanation", overflow="fold")
        for c in rep.conflicts:
            ctable.add_row(c.field, str(c.chosen_value), c.chosen_source.display_name, c.explanation)
        console.print(ctable)


@app.command()
def detect(path: Path) -> None:
    """Report which adapter would handle a given file."""
    adapter_cls = detect_adapter(path)
    if adapter_cls is None:
        _echo(f"[red]No adapter matches[/red] {path}")
        raise typer.Exit(code=1)
    _echo(f"{path.name} -> [green]{adapter_cls.source_type.display_name}[/green]")


@app.command()
def policies() -> None:
    """Print the documented merge policy for every field."""
    from app.merge.resolver import FIELD_POLICIES

    if console:
        table = Table(title="Merge policies", header_style="bold magenta")
        table.add_column("Field")
        table.add_column("Policy", overflow="fold")
        for fieldname, policy in FIELD_POLICIES.items():
            table.add_row(fieldname, policy)
        console.print(table)
    else:  # pragma: no cover
        for fieldname, policy in FIELD_POLICIES.items():
            typer.echo(f"{fieldname}: {policy}")


if __name__ == "__main__":
    app()
