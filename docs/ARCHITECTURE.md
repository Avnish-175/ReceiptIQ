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

## Phase 4: Warranty, Return Policy & Reminder Architecture

- **Models & Constraints**:
  - `Warranty` includes optional `purchase_item_id` (`FK -> purchase_items.id`, `ON DELETE SET NULL`) to support both whole-purchase and item-level warranties.
  - `ReturnPolicy` links to `Purchase` (`return_deadline`, `policy_details`).
  - `Reminder` includes optional `purchase_id`, `warranty_id`, and `return_policy_id` foreign keys (`ON DELETE CASCADE`), `is_auto_generated`, `source_type` (`warranty`, `return_policy`, `manual`), `interval_days`, `notification_status` (`pending`, `delivered`, `dismissed`), `notified_at`, `created_at`, and `updated_at` (all timestamps timezone-aware UTC).
  - Partial unique indexes (`uq_reminders_warranty_interval`, `uq_reminders_return_policy_interval`) enforce at the database level that at most one auto-generated reminder exists per `(warranty_id, interval_days)` or `(return_policy_id, interval_days)`.
- **Automatic Reminder Synchronization**:
  - `WarrantyService` and `ReturnPolicyService` invoke `ReminderService.sync_warranty_reminders` and `ReminderService.sync_return_policy_reminders` inside the same database transaction.
  - Default lead-time intervals are `30`, `7`, and `1` days before the deadline at `09:00 UTC`.
  - Past intervals (`reminder_date <= now`) are skipped gracefully; stale uncompleted auto-reminders that move into the past are removed.
  - `UserSettings.notification_preferences` (`warranty_alerts`, `return_alerts`) is checked on every sync; disabling a preference skips generation and removes existing auto-generated reminders for that source without touching manual reminders (`is_auto_generated = false`).
- **Extensible Notification Channel**:
  - `app/services/notification_service.py` defines a `NotificationChannel` protocol and `InAppNotificationChannel` implementation so external channels (email, push, SMS) can be added later without modifying reminder synchronization logic.
- **Database Migration**:
  - Apply `backend/migrations/versions/0004_phase4_warranty_return_reminder_fields.py` via `alembic upgrade head` (or `Base.metadata.create_all` on a fresh database).

## Phase 5: Global Search & CPU-Only Spending Intelligence

- **Unified Global Search (`SearchRepository` / `SearchService`)**:
  - Executes a user-scoped PostgreSQL `UNION ALL` query across `purchases` (outer-joined with `categories` and `exists` on `purchase_items`) and `receipts` (excluding already-converted receipts when `type=all` to prevent duplicate results for the same transaction).
  - Computes SQL-level relevance scores preferring exact and prefix merchant/invoice matches over partial notes or OCR text matches.
  - Excludes internal storage paths (`stored_file_path`, `stored_filename`) and raw `ocr_metadata` from search responses.
- **CPU-Only Anomaly Detection (`backend/app/ai/anomaly_detection/detector.py`)**:
  - Uses deterministic statistical baselines (`Decimal`, `statistics.median`, Median Absolute Deviation / modified Z-score) strictly grouped by currency.
  - Evaluates three signals when sufficient history exists: unusually high individual purchases (`>= 5` purchases), unusual monthly category spending (`>= 4` transactions across `>= 2` prior months, normalized to the same elapsed day-of-month fraction via prorated daily rate so incomplete current months are not compared raw against full prior months), and unusual merchant spending (`>= 3` transactions at the merchant).
  - Does not use trained machine-learning models, vector databases, GPUs, or external AI APIs. Detected anomalies indicate statistical deviations from personal spending history and do **not** constitute proof of fraud.
- **Record-Level Frontend Navigation**:
  - `SearchPage`, `DashboardPage`, `IntelligencePage`, `ReceiptsPage`, `WarrantiesPage`, and `RemindersPage` deep-link directly to specific records using URL query parameters (`?purchaseId=`, `?receiptId=`, `?warrantyId=`, `?tab=returns`), preserving selection on refresh and clearing parameters on modal close.
- **Spending Intelligence (`IntelligenceService`)**:
  - Reuses `AnalyticsService` for currency summaries, top categories, and top merchants, combined with bounded PostgreSQL queries (up to 365 days / 1,000 recent purchases) for category/merchant month-over-month changes, recurring patterns, and highest transactions.
  - Returns explicit `has_sufficient_data=false` states when transaction history is insufficient, and annotates month-to-date comparisons against full prior months.
