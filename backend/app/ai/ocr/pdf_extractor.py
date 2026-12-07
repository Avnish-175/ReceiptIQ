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
        ocr_confidences: list[float] = []
        native_pages = 0
        ocr_pages = 0

        try:
            for page_idx in range(doc.page_count):
                page = doc.load_page(page_idx)
                native_text = (page.get_text("text") or "").strip()

                if len(native_text) >= cls.MIN_NATIVE_TEXT_CHARS:
                    native_pages += 1
                    page_texts.append(native_text)
                else:
                    ocr_pages += 1
                    pix = page.get_pixmap(dpi=cls.RENDER_DPI, colorspace=fitz.csRGB)
                    img_np = np.frombuffer(pix.samples, dtype=np.uint8).reshape(
                        pix.height, pix.width, pix.n
                    )
                    preprocessed = ImagePreprocessor.preprocess_array(img_np)
                    ocr_res = OCRService.run_on_image_array(preprocessed)
                    if ocr_res.text:
                        page_texts.append(ocr_res.text)
                    if ocr_res.confidence is not None:
                        ocr_confidences.append(ocr_res.confidence)
                    for r in ocr_res.regions:
                        r["page"] = page_idx + 1
                        all_regions.append(r)

            avg_conf = round(sum(ocr_confidences) / len(ocr_confidences), 4) if ocr_confidences else None
            engine_label = (
                "pymupdf_native"
                if ocr_pages == 0
                else ("rapidocr_cpu" if native_pages == 0 else "pymupdf+rapidocr_cpu")
            )
            return OCRResult(
                text="\n\n".join(page_texts).strip(),
                confidence=avg_conf,
                regions=all_regions,
                page_count=doc.page_count,
                engine=engine_label,
            )
        finally:
            doc.close()
