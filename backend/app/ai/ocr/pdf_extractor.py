import fitz  # PyMuPDF
import numpy as np

from app.ai.ocr.image_preprocessor import ImagePreprocessor
from app.ai.ocr.ocr_service import OCRResult, OCRService


class PDFExtractor:
    """Extract text from PDFs using PyMuPDF first, falling back to CPU RapidOCR per page."""

    MIN_NATIVE_TEXT_CHARS = 40
    RENDER_DPI = 180

    @classmethod
    def extract(cls, file_path: str) -> OCRResult:
        doc = fitz.open(file_path)
        if doc.page_count == 0:
            doc.close()
            raise ValueError("The uploaded PDF contains no pages.")

        page_texts: list[str] = []
        all_regions: list[dict] = []
        confidences: list[float] = []

        try:
            for page_idx in range(doc.page_count):
                page = doc.load_page(page_idx)
                native_text = (page.get_text("text") or "").strip()

                if len(native_text) >= cls.MIN_NATIVE_TEXT_CHARS:
                    page_texts.append(native_text)
                    confidences.append(1.0)
                else:
                    pix = page.get_pixmap(dpi=cls.RENDER_DPI, colorspace=fitz.csRGB)
                    img_np = np.frombuffer(pix.samples, dtype=np.uint8).reshape(
                        pix.height, pix.width, pix.n
                    )
                    preprocessed = ImagePreprocessor.preprocess_array(img_np)
                    ocr_res = OCRService.run_on_image_array(preprocessed)
                    if ocr_res.text:
                        page_texts.append(ocr_res.text)
                    if ocr_res.confidence is not None:
                        confidences.append(ocr_res.confidence)
                    for r in ocr_res.regions:
                        r["page"] = page_idx + 1
                        all_regions.append(r)

            avg_conf = round(sum(confidences) / len(confidences), 4) if confidences else None
            return OCRResult(
                text="\n\n".join(page_texts).strip(),
                confidence=avg_conf,
                regions=all_regions,
                page_count=doc.page_count,
                engine="pymupdf+rapidocr_cpu",
            )
        finally:
            doc.close()
