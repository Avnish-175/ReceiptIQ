# ReceiptIQ API Design

Base prefix: `/api`

## Implemented Endpoints (Phase 1)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | API and PostgreSQL connectivity check |
| `POST` | `/api/auth/register` | Public | Register user and return JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT |
| `GET` | `/api/auth/me` | Bearer JWT | Get current authenticated user |

## Prepared Route Modules (Phase 2+)

- `/api/receipts`
- `/api/purchases`
- `/api/analytics`
- `/api/warranties`
- `/api/reminders`
- `/api/search`
