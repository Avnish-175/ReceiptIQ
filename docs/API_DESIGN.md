# ReceiptIQ API Design

Base prefix: `/api`

## Implemented Endpoints (Phase 1)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API and PostgreSQL connectivity check |
| `POST` | `/api/auth/register` | Public | Register user and return JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT |
| `GET` | `/api/auth/me` | Bearer JWT | Get current authenticated user |

## Receipt Endpoints (Phase 2)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/receipts` | Bearer JWT | Upload receipt image/PDF and queue CPU OCR |
| `GET` | `/api/receipts` | Bearer JWT | List authenticated user's receipts (paginated) |
| `GET` | `/api/receipts/{receipt_id}` | Bearer JWT | Get receipt details, OCR text, and extracted fields |
| `GET` | `/api/receipts/{receipt_id}/file` | Bearer JWT | Stream original uploaded receipt file |
| `PATCH` | `/api/receipts/{receipt_id}/review` | Bearer JWT | Save user-corrected fields and mark reviewed |
| `DELETE` | `/api/receipts/{receipt_id}` | Bearer JWT | Delete receipt record and stored file |

## Prepared Route Modules (Phase 3+)

- `/api/receipts`
- `/api/purchases`
- `/api/analytics`
- `/api/warranties`
- `/api/reminders`
- `/api/search`
