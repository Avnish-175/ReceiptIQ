# ReceiptIQ Architecture

## Overview

ReceiptIQ follows a layered, modular architecture:

- **Frontend (`frontend/`)**: React 18 + TypeScript + Vite + Tailwind CSS, using Zustand for auth state, TanStack Query for server state, and Axios for API communication.
- **Backend (`backend/app/`)**: FastAPI with clear separation between `api/routes/` (HTTP), `services/` (business logic), `repositories/` (data access), `models/` (SQLAlchemy ORM), and `schemas/` (Pydantic v2).
- **Database**: PostgreSQL 16+ using Psycopg 3 (`postgresql+psycopg://...`) with connection pooling (`pool_pre_ping=True`).
- **AI/ML (`backend/app/ai/`)**: Modular package prepared for local-first processing (RapidOCR, OpenCV, PyMuPDF, rule-based extraction, Sentence Transformers, Scikit-learn) with optional external LLM fallback.
