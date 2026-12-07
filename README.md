# ReceiptIQ

AI-powered receipt and purchase intelligence application built with **FastAPI**, **SQLAlchemy 2.x**, **PostgreSQL 16+**, **React**, **TypeScript**, and **Tailwind CSS**.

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
