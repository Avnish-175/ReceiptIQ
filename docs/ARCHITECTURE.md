# ReceiptIQ Architecture

## Overview

ReceiptIQ follows a layered, modular architecture:

- **Frontend (`frontend/`)**: React 18 + TypeScript + Vite + Tailwind CSS, using Zustand for auth state, TanStack Query for server state, and Axios for API communication.
- **Backend (`backend/app/`)**: FastAPI with clear separation between `api/routes/` (HTTP), `services/` (business logic), `repositories/` (data access), `models/` (SQLAlchemy ORM), and `schemas/` (Pydantic v2).
- **Database**: PostgreSQL 16+ using Psycopg 3 (`postgresql+psycopg://...`) with connection pooling (`pool_pre_ping=True`).
- **AI/ML (`backend/app/ai/`)**:
  - `ocr/image_preprocessor.py`: CPU-only OpenCV + Pillow EXIF orientation, resizing, and denoising.
  - `ocr/ocr_service.py`: Lazy-initialized CPU-only RapidOCR engine.
  - `ocr/pdf_extractor.py`: PyMuPDF native text extraction with RapidOCR fallback for scanned pages.
  - `extraction/receipt_extractor.py`: Rule-based extraction for merchant, totals, dates, currencies (`INR`/`USD`), payment methods (`UPI`/`Card`/`Cash`), and line items.
  - `categorization/categorizer.py`: Rule-based keyword categorizer mapping merchants and line items to default or custom categories.
