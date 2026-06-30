"""Optional FastAPI surface for the candidate transformer.

Run with:  uvicorn main:app --reload

The HTTP layer mirrors the CLI: it accepts source files, runs the exact same
pipeline, and returns the projected record plus reports. It deliberately adds no
business logic — the engine is the single source of truth, exercised identically
whether invoked from CLI, API, or tests.
"""

from __future__ import annotations

import tempfile
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile

from app import __version__
from app.adapters.registry import registered_sources
from app.merge.resolver import FIELD_POLICIES
from app.models.config import ProjectionConfig
from app.models.provenance import SourceType
from app.pipeline.pipeline import InputSpec, Pipeline
from app.pipeline.serialization import outcome_to_document
from app.projection.config_engine import load_config
from app.utils.logging import PipelineLogger

app = FastAPI(title="Candidate Transformer", version=__version__)

_CONFIG_DIR = Path(__file__).parent / "configs"


@app.get("/")
def info() -> dict:
    return {
        "service": "candidate-transformer",
        "version": __version__,
        "sources": [s.display_name for s in registered_sources()],
        "configs": [p.stem for p in _CONFIG_DIR.glob("*.json")],
    }


@app.get("/policies")
def policies() -> dict:
    return FIELD_POLICIES


@app.get("/configs/{name}")
def get_config(name: str) -> dict:
    path = _CONFIG_DIR / f"{name}.json"
    if not path.exists():
        raise HTTPException(status_code=404, detail=f"config '{name}' not found")
    return load_config(path).model_dump(by_alias=True)


@app.post("/transform")
async def transform(
    config: str = Form("default", description="Config name (configs/<name>.json)."),
    region: str = Form("IN"),
    resume: Optional[UploadFile] = File(None),
    csv: Optional[UploadFile] = File(None),
    ats: Optional[UploadFile] = File(None),
    github: Optional[UploadFile] = File(None),
    notes: Optional[UploadFile] = File(None),
) -> dict:
    config_path = _CONFIG_DIR / f"{config}.json"
    if not config_path.exists():
        raise HTTPException(status_code=400, detail=f"unknown config '{config}'")
    cfg: ProjectionConfig = load_config(config_path)

    uploads = [
        (resume, SourceType.RESUME),
        (csv, SourceType.RECRUITER_CSV),
        (ats, SourceType.ATS_JSON),
        (github, SourceType.GITHUB),
        (notes, SourceType.RECRUITER_NOTES),
    ]

    with tempfile.TemporaryDirectory() as tmp:
        inputs: list[InputSpec] = []
        for upload, stype in uploads:
            if upload is None:
                continue
            # Preserve a sane suffix so detection/extension logic still works.
            dest = Path(tmp) / (upload.filename or f"{stype.value}")
            dest.write_bytes(await upload.read())
            inputs.append(InputSpec(path=dest, source_type=stype))

        if not inputs:
            raise HTTPException(status_code=400, detail="no source files provided")

        result = Pipeline(cfg, logger=PipelineLogger(echo=False), default_region=region).run(inputs)

    if not result.outcomes:
        raise HTTPException(status_code=422, detail="pipeline produced no candidates")

    return {
        "candidates": [outcome_to_document(o) for o in result.outcomes],
        "logs": result.logs,
    }
