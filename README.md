# ReceiptIQ

AI-powered receipt and purchase intelligence application built with **FastAPI**, **SQLAlchemy 2.x**, **PostgreSQL 16+**, **React**, **TypeScript**, and **Tailwind CSS**.

## Phase 5 Status

Implemented:
- Unified Global Search (`GET /api/search`) across purchases (merchant, notes, category, payment method, line items) and receipts (merchant, invoice number, address, OCR text, extracted line items) with type, date, amount, and currency filters, relevance ordering, and pagination
- CPU-only statistical spending anomaly detection (`backend/app/ai/anomaly_detection/detector.py`) using Median and Median Absolute Deviation (MAD) per currency, category, and merchant — no trained ML models, no GPU, and no external AI APIs
- Spending Intelligence endpoints (`/api/intelligence/overview`, `/api/intelligence/anomalies`, `/api/intelligence/insights`) providing month-over-month changes, category/merchant shifts, recurring pattern detection, highest transactions, and deterministic natural-language summaries
- Frontend Search page (`/search`), Spending Intelligence page (`/intelligence`), navigation links, and Dashboard AI Spending Insights section

## Phase 4 Status

Implemented:
- Warranty management CRUD (`/api/warranties/*`) with purchase & optional item linking, duration/end-date calculation, status filtering (`active`, `expiring_soon`, `expired`), merchant/item search, and pagination
- Return policy tracking CRUD (`/api/return-policies/*`) with deadline validation, remaining days, status filtering (`upcoming`, `expired`), search, and pagination
- Reminder management CRUD (`/api/reminders/*`) with completion toggling (`PATCH /api/reminders/{reminder_id}/complete`), status filtering (`pending`, `completed`, `overdue`, `upcoming`), date sorting, and optional purchase/warranty/return-policy links
- Automatic reminder generation and synchronization (30, 7, and 1 day before deadline) respecting `UserSettings.notification_preferences` (`warranty_alerts`, `return_alerts`), preventing duplicates via partial unique indexes, and preserving manual reminders
- Frontend Warranties & Returns page, Reminders page, Settings notification toggles, Purchase details integration, and Dashboard upcoming widgets
- Alembic migration script `backend/migrations/versions/0004_phase4_warranty_return_reminder_fields.py` (run `alembic upgrade head` against your PostgreSQL database before starting the backend)

## Phase 3 Status

Implemented:
- Purchase management CRUD (`/api/purchases/*`) with pagination, search, filtering, and sorting
- Reviewed receipt-to-purchase conversion (`POST /api/purchases/from-receipt/{receipt_id}`) with duplicate prevention (`uq_purchases_receipt_id`)
- Rule-based expense categorization (`ExpenseCategorizer`) with 11 default categories and custom user categories (`/api/categories`)
- PostgreSQL-aggregated analytics (`/api/analytics/overview`) grouped by currency, date range, category, and merchant
- Full frontend Purchases, Analytics, and real-data Dashboard pages

## Phase 2 Status

Implemented:
- Secure receipt upload (`JPG`, `JPEG`, `PNG`, `WEBP`, `PDF`, default max `10 MB` via `MAX_UPLOAD_SIZE_MB`) with magic-byte validation and private storage (`backend/storage/receipts/<user_id>/`)
- CPU-only OCR pipeline using `RapidOCR` (`rapidocr-onnxruntime`), `OpenCV` (`opencv-python-headless`), `Pillow`, and `PyMuPDF`
- Rule-based structured extraction (merchant, date, time, invoice number, subtotal, tax, discount, total, currency including `INR`/`₹`, payment method including `UPI`, line items)
- Asynchronous background processing via FastAPI `BackgroundTasks` and `ProcessingJob` lifecycle
- Receipt review, correction, file streaming, and deletion endpoints (`/api/receipts/*`)
- Interactive Receipts page with drag-and-drop upload, live status updates, preview, and field correction modal

Implemented:
- Project structure and modular backend/frontend architecture
- PostgreSQL 16+ configuration with Psycopg 3 (`postgresql+psycopg://`) and Alembic
- Initial SQLAlchemy models (`User`, `Receipt`, `Purchase`, `PurchaseItem`, `Category`, `Warranty`, `ReturnPolicy`, `Reminder`, `ProcessingJob`, `UserSettings`)
- Argon2 password hashing and JWT authentication (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`)
- Health check endpoint (`/api/health`) and modular route stubs
- Responsive React + TypeScript frontend with authentication, route guards, and dashboard

## Local PostgreSQL Setup

1. Install PostgreSQL 16+ and create the database and user:

```sql
CREATE USER receiptiq_user WITH PASSWORD 'your_secure_password_here';
CREATE DATABASE receipt_iq_db OWNER receiptiq_user ENCODING 'UTF8';
GRANT ALL PRIVILEGES ON DATABASE receipt_iq_db TO receiptiq_user;
```

2. Copy `backend/.env.example` to `backend/.env` and update `DB_PASSWORD` and `SECRET_KEY`.

3. Install backend dependencies and run migrations:

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
alembic revision --autogenerate -m "Initial Phase 1 schema"
alembic upgrade head
uvicorn app.main:app --reload
```

4. Install frontend dependencies and start Vite:

```bash
cd frontend
npm install
npm run dev
```

## Database Connection Troubleshooting

- **Authentication failed**: Verify `DB_USER`, `DB_PASSWORD`, and `pg_hba.conf` authentication method (`scram-sha-256` or `md5`).
- **Connection refused**: Ensure the PostgreSQL service is running and listening on `DB_HOST:DB_PORT` (default `localhost:5432`).
- **Database does not exist**: Confirm `receipt_iq_db` was created and owned by `receiptiq_user`.
