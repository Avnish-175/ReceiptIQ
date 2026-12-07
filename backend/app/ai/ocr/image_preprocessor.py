import cv2
import numpy as np
from PIL import Image, ImageOps


class ImagePreprocessor:
    """CPU-only image preprocessing for receipt OCR."""

    MAX_DIMENSION = 2400

    @classmethod
    def load_and_preprocess(cls, file_path: str) -> np.ndarray:
        """Load image, fix EXIF orientation, resize if needed, and apply light denoising."""
        with Image.open(file_path) as pil_img:
            pil_img = ImageOps.exif_transpose(pil_img)
            if pil_img.mode != "RGB":
                pil_img = pil_img.convert("RGB")
            img_np = np.array(pil_img)

        # Convert RGB to BGR for OpenCV
        bgr = cv2.cvtColor(img_np, cv2.COLOR_RGB2BGR)
        return cls.preprocess_array(bgr)

    @classmethod
    def preprocess_array(cls, image: np.ndarray) -> np.ndarray:
        """Preprocess an OpenCV image array without over-thresholding."""
        height, width = image.shape[:2]
        max_side = max(height, width)
        if max_side > cls.MAX_DIMENSION:
            scale = cls.MAX_DIMENSION / float(max_side)
            image = cv2.resize(
                image,
                (int(width * scale), int(height * scale)),
                interpolation=cv2.INTER_AREA,
            )

        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if len(image.shape) == 3 else image
        denoised = cv2.fastNlMeansDenoising(gray, h=8, templateWindowSize=7, searchWindowSize=21)
        return denoised
