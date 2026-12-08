/**
 * Shared ReceiptIQ frontend data models and status constants.
 * TypeScript compile-time interfaces were removed during JS conversion.
 */

export const PROCESSING_STATUSES = ['pending', 'processing', 'completed', 'failed'];
export const REVIEW_STATUSES = ['needs_review', 'reviewed'];
export const WARRANTY_STATUSES = ['active', 'expiring_soon', 'expired'];
export const RETURN_POLICY_STATUSES = ['upcoming', 'expiring_soon', 'expired'];
export const REMINDER_STATUSES = ['upcoming', 'overdue', 'completed'];
export const ANOMALY_SEVERITIES = ['low', 'medium', 'high'];
