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

## Purchase & Category Endpoints (Phase 3)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/purchases` | Bearer JWT | Create manual purchase |
| `POST` | `/api/purchases/from-receipt/{receipt_id}` | Bearer JWT | Convert reviewed receipt to purchase |
| `GET` | `/api/purchases` | Bearer JWT | List purchases with search, filters, sort, pagination |
| `GET` | `/api/purchases/{purchase_id}` | Bearer JWT | Get purchase details |
| `PATCH` | `/api/purchases/{purchase_id}` | Bearer JWT | Update purchase |
| `DELETE` | `/api/purchases/{purchase_id}` | Bearer JWT | Delete purchase (preserves receipt) |
| `GET` | `/api/categories` | Bearer JWT | List system and user categories |
| `POST` | `/api/categories` | Bearer JWT | Create custom category |

## Analytics Endpoints (Phase 3)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/analytics/overview` | Bearer JWT | Currency-grouped PostgreSQL spending analytics |
| `GET` | `/api/analytics/summary` | Bearer JWT | Alias for analytics overview |

## Warranty, Return Policy & Reminder Endpoints (Phase 4)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/warranties` | Bearer JWT | Create warranty (calculates `end_date` or `duration_months`) and sync auto-reminders |
| `GET` | `/api/warranties` | Bearer JWT | List warranties with `status` (`all`, `active`, `expiring_soon`, `expired`), `search`, `purchase_id`, pagination |
| `GET` | `/api/warranties/{warranty_id}` | Bearer JWT | Get warranty details |
| `PATCH` | `/api/warranties/{warranty_id}` | Bearer JWT | Update warranty and synchronize auto-reminders |
| `DELETE` | `/api/warranties/{warranty_id}` | Bearer JWT | Delete warranty and its auto-generated reminders |
| `POST` | `/api/return-policies` | Bearer JWT | Create return policy and sync auto-reminders |
| `GET` | `/api/return-policies` | Bearer JWT | List return policies with `status` (`all`, `upcoming`, `expired`), `search`, `purchase_id`, pagination |
| `GET` | `/api/return-policies/{policy_id}` | Bearer JWT | Get return policy details |
| `PATCH` | `/api/return-policies/{policy_id}` | Bearer JWT | Update return policy and synchronize auto-reminders |
| `DELETE` | `/api/return-policies/{policy_id}` | Bearer JWT | Delete return policy and its auto-generated reminders |
| `POST` | `/api/reminders` | Bearer JWT | Create manual reminder (optional `purchase_id`, `warranty_id`, `return_policy_id`) |
| `GET` | `/api/reminders` | Bearer JWT | List reminders with `status` (`all`, `pending`, `completed`, `overdue`, `upcoming`), `sort_order`, link filters, pagination |
| `GET` | `/api/reminders/{reminder_id}` | Bearer JWT | Get reminder details |
| `PATCH` | `/api/reminders/{reminder_id}` | Bearer JWT | Update reminder |
| `PATCH` | `/api/reminders/{reminder_id}/complete` | Bearer JWT | Mark reminder complete or incomplete |
| `DELETE` | `/api/reminders/{reminder_id}` | Bearer JWT | Delete reminder |

## Search & Spending Intelligence Endpoints (Phase 5)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/search` | Bearer JWT | Unified paginated search across purchases and receipts (`q`, `type`, `date_from`, `date_to`, `min_amount`, `max_amount`, `currency`, `page`, `page_size`) |
| `GET` | `/api/intelligence/overview` | Bearer JWT | Combined spending insights, anomalies, category/merchant changes, and recurring patterns (`currency`) |
| `GET` | `/api/intelligence/anomalies` | Bearer JWT | CPU-only Median/MAD statistical anomaly detection (`currency`) |
| `GET` | `/api/intelligence/insights` | Bearer JWT | Deterministic spending insights, month-over-month comparisons, and recurring patterns (`currency`) |
