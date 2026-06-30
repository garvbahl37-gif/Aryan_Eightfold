"""Projection configuration model.

The projection layer is fully data-driven: an analyst can reshape the output for
a recruiter view, an interviewer view, an API contract, etc. *without touching
code*, simply by editing a JSON config. This module defines the validated schema
those JSON files must satisfy.
"""

from __future__ import annotations

from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field


class MissingPolicy(str, Enum):
    """What to do when a mapped source path resolves to nothing."""

    NULL = "null"      # emit the key with a null value
    OMIT = "omit"      # drop the key entirely
    ERROR = "error"    # fail projection (surfaced as a validation error)


class TransformOp(str, Enum):
    """Optional per-field post-processing applied after extraction."""

    NONE = "none"
    UPPER = "upper"
    LOWER = "lower"
    TITLE = "title"
    JOIN_COMMA = "join_comma"   # list[str] -> "a, b, c"
    COUNT = "count"             # list -> length
    FIRST = "first"             # list -> first element


class FieldType(str, Enum):
    """Optional declared output type, checked by the schema validator."""

    STRING = "string"
    NUMBER = "number"
    BOOLEAN = "boolean"
    ARRAY = "array"
    OBJECT = "object"
    ANY = "any"


class FieldMapping(BaseModel):
    """One output field: where it comes from and how it is shaped."""

    path: str = Field(description="Dotted output path, e.g. 'contact.primary_email'.")
    from_: str = Field(
        alias="from",
        description="Source path in the canonical record, e.g. 'emails[0]' or 'skills[].name'.",
    )
    required: bool = False
    type: FieldType = FieldType.ANY
    transform: TransformOp = TransformOp.NONE
    default: object = None

    model_config = {"populate_by_name": True}


class ProjectionConfig(BaseModel):
    """A complete, named output projection."""

    name: str = "default"
    description: Optional[str] = None
    fields: list[FieldMapping] = Field(default_factory=list)

    include_confidence: bool = False
    include_provenance: bool = False
    include_overall_confidence: bool = True
    on_missing: MissingPolicy = MissingPolicy.NULL

    model_config = {"populate_by_name": True}
