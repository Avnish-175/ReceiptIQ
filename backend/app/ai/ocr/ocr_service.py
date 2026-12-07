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
                    from rapidocr_onnxruntime import RapidOCR

                    logger.info("Initializing RapidOCR on CPU")
                    cls._engine = RapidOCR()
        return cls._engine

    @classmethod
    def run_on_image_array(cls, image: np.ndarray) -> OCRResult:
        engine = cls._get_engine()
        result, _ = engine(image)

        if not result:
            return OCRResult(text="", confidence=None, regions=[], page_count=1)

        lines: list[str] = []
        confidences: list[float] = []
        regions: list[dict[str, Any]] = []

        for item in result:
            # RapidOCR returns [box, text, score]
            box, text, score = item[0], str(item[1]).strip(), float(item[2])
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
