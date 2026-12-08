import logging
import threading
from dataclasses import dataclass
from typing import Any
import numpy as np

logger = logging.getLogger(__name__)


@dataclass
class OCRResult:
    text: str
    confidence: float | None
    regions: list[dict[str, Any]]
    page_count: int = 1
    engine: str = "rapidocr_cpu"


class OCRService:
    """Thread-safe, lazy-initialized CPU-only RapidOCR service."""

    _engine: Any = None
    _lock = threading.Lock()

    @classmethod
    def _get_engine(cls) -> Any:
        if cls._engine is None:
            with cls._lock:
                if cls._engine is None:
                    try:
                        from rapidocr import RapidOCR
                    except ImportError:
                        from rapidocr_onnxruntime import RapidOCR

                    logger.info("Initializing RapidOCR on CPU")
                    cls._engine = RapidOCR()
        return cls._engine

    @classmethod
    def _iter_items(cls, raw_output: Any) -> list[tuple[Any, str, float]]:
        """Normalize output across rapidocr (>=3.x) and rapidocr_onnxruntime (1.x)."""
        if raw_output is None:
            return []

        if isinstance(raw_output, tuple):
            items = raw_output[0] or []
            return [
                (item[0], str(item[1]).strip(), float(item[2]))
                for item in items
                if len(item) >= 3
            ]

        txts = getattr(raw_output, "txts", None)
        if not txts:
            return []
        scores = getattr(raw_output, "scores", None) or ()
        boxes = getattr(raw_output, "boxes", None)
        normalized: list[tuple[Any, str, float]] = []
        for idx, raw_text in enumerate(txts):
            text = str(raw_text).strip()
            score = float(scores[idx]) if idx < len(scores) else 0.0
            box = boxes[idx] if boxes is not None and idx < len(boxes) else None
            if hasattr(box, "tolist"):
                box = box.tolist()
            normalized.append((box, text, score))
        return normalized

    @classmethod
    def run_on_image_array(cls, image: np.ndarray) -> OCRResult:
        engine = cls._get_engine()
        raw_output = engine(image)
        items = cls._iter_items(raw_output)

        if not items:
            return OCRResult(text="", confidence=None, regions=[], page_count=1)

        lines: list[str] = []
        confidences: list[float] = []
        regions: list[dict[str, Any]] = []

        for box, text, score in items:
            if text:
                lines.append(text)
                confidences.append(score)
                regions.append({"text": text, "confidence": round(score, 4), "box": box})

        avg_conf = round(sum(confidences) / len(confidences), 4) if confidences else None
        return OCRResult(
            text="\n".join(lines),
            confidence=avg_conf,
            regions=regions,
            page_count=1,
        )
