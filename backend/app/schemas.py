from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class PredictionInput(BaseModel):
    dish: str = Field(min_length=1, max_length=120)
    category: str = Field(default="", max_length=100)
    diners: int = Field(ge=1, le=50_000)
    planned_kg: float = Field(ge=0.1, le=10_000)
    temperature: float = Field(default=28, ge=-20, le=100)
    is_weekend: bool = False
    is_special_event: bool = False
    price_per_raw_kg: float = Field(default=45, gt=0, le=1_000_000)


class GroceryInput(BaseModel):
    dish: str = Field(min_length=1, max_length=120)
    diners: int = Field(ge=1, le=50_000)


class Coordinate(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class ImageCheckInput(BaseModel):
    freshness: Literal["SAFE", "CAUTION", "UNSAFE", "UNCLEAR"]
    visibleSigns: list[str] = Field(default_factory=list, max_length=6)
    method: Literal["gemini", "manual", "demo"] = "gemini"
    confidence: float | None = Field(default=None, ge=0, le=1)


class DonationInput(BaseModel):
    dishName: str = Field(min_length=1, max_length=160)
    surplusKg: float = Field(gt=0, le=10_000)
    gramsPerMeal: float = Field(gt=0, le=10_000)
    cookedAt: datetime
    temperatureC: float = Field(ge=-20, le=100)
    imageCheckStatus: Literal["no visible spoilage", "caution", "suspected spoilage"] = "no visible spoilage"
    imageCheck: ImageCheckInput | None = None
    selfCheckConfirmed: bool = False
