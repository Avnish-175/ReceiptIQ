export interface User {
  id: number;
  name: string;
  email: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface ApiError {
  detail: string;
}

export interface LineItem {
  description: string;
  quantity: number | null;
  unit_price: number | null;
  total: number | null;
}

export interface ReceiptSummary {
  id: number;
  original_filename: string;
  file_type: string;
  file_size: number;
  processing_status: 'pending' | 'processing' | 'completed' | 'failed';
  review_status: 'needs_review' | 'reviewed';
  merchant_name: string | null;
  receipt_date: string | null;
  total_amount: string | null;
  currency: string | null;
  overall_confidence: string | null;
  purchase_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface ReceiptDetail extends ReceiptSummary {
  mime_type: string;
  processing_error: string | null;
  raw_ocr_text: string | null;
  ocr_metadata: Record<string, unknown> | null;
  merchant_address: string | null;
  merchant_phone: string | null;
  receipt_time: string | null;
  invoice_number: string | null;
  subtotal: string | null;
  tax_amount: string | null;
  discount_amount: string | null;
  payment_method: string | null;
  extracted_line_items: LineItem[] | null;
  uncertain_fields: string[] | null;
}

export interface ReceiptListResponse {
  items: ReceiptSummary[];
  total: number;
  page: number;
  page_size: number;
}

export interface ReceiptReviewPayload {
  merchant_name?: string | null;
  merchant_address?: string | null;
  merchant_phone?: string | null;
  receipt_date?: string | null;
  receipt_time?: string | null;
  invoice_number?: string | null;
  subtotal?: string | null;
  tax_amount?: string | null;
  discount_amount?: string | null;
  total_amount?: string | null;
  currency?: string | null;
  payment_method?: string | null;
  extracted_line_items?: LineItem[] | null;
  review_status?: 'needs_review' | 'reviewed';
}

export interface Category {
  id: number;
  user_id: number | null;
  name: string;
  color: string;
}

export interface PurchaseItem {
  id?: number;
  item_name: string;
  quantity: string;
  unit_price: string;
  total_price: string;
  category_id?: number | null;
}

export interface Purchase {
  id: number;
  receipt_id: number | null;
  category_id: number | null;
  category: Category | null;
  merchant_name: string;
  purchase_date: string;
  subtotal: string;
  tax: string;
  discount_amount: string;
  total: string;
  currency: string;
  payment_method: string | null;
  is_category_manual: boolean;
  notes: string | null;
  items: PurchaseItem[];
  created_at: string;
  updated_at: string;
}

export interface PurchaseListResponse {
  items: Purchase[];
  total: number;
  page: number;
  page_size: number;
}

export interface PurchasePayload {
  merchant_name: string;
  purchase_date: string;
  subtotal?: string;
  tax?: string;
  discount_amount?: string;
  total: string;
  currency: string;
  payment_method?: string | null;
  category_id?: number | null;
  notes?: string | null;
  items?: PurchaseItem[];
}

export interface CurrencySummary {
  currency: string;
  total_spending: string;
  purchase_count: number;
  average_amount: string;
  current_month_spending: string;
  previous_month_spending: string;
}

export interface SpendingTrendPoint {
  period: string;
  currency: string;
  total: string;
  count: number;
}

export interface CategorySpendingItem {
  category_id: number | null;
  category_name: string;
  color: string;
  currency: string;
  total: string;
  count: number;
}

export interface MerchantSpendingItem {
  merchant_name: string;
  currency: string;
  total: string;
  count: number;
}

export interface AnalyticsOverview {
  currency_summaries: CurrencySummary[];
  spending_over_time: SpendingTrendPoint[];
  category_breakdown: CategorySpendingItem[];
  merchant_breakdown: MerchantSpendingItem[];
  recent_purchases: Purchase[];
}

export type WarrantyStatus = 'active' | 'expiring_soon' | 'expired';

export interface Warranty {
  id: number;
  user_id: number;
  purchase_id: number;
  purchase_item_id: number | null;
  start_date: string;
  end_date: string;
  duration_months: number | null;
  notes: string | null;
  merchant_name: string | null;
  item_name: string | null;
  remaining_days: number;
  status: WarrantyStatus;
}

export interface WarrantyListResponse {
  items: Warranty[];
  total: number;
  page: number;
  page_size: number;
}

export interface WarrantyPayload {
  purchase_id: number;
  purchase_item_id?: number | null;
  start_date: string;
  end_date?: string | null;
  duration_months?: number | null;
  notes?: string | null;
}

export interface WarrantyUpdatePayload {
  purchase_item_id?: number | null;
  start_date?: string;
  end_date?: string;
  duration_months?: number | null;
  notes?: string | null;
}

export type ReturnPolicyStatus = 'upcoming' | 'expiring_soon' | 'expired';

export interface ReturnPolicy {
  id: number;
  user_id: number;
  purchase_id: number;
  return_deadline: string;
  policy_details: string | null;
  merchant_name: string | null;
  purchase_date: string | null;
  remaining_days: number;
  status: ReturnPolicyStatus;
}

export interface ReturnPolicyListResponse {
  items: ReturnPolicy[];
  total: number;
  page: number;
  page_size: number;
}

export interface ReturnPolicyPayload {
  purchase_id: number;
  return_deadline: string;
  policy_details?: string | null;
}

export interface ReturnPolicyUpdatePayload {
  return_deadline?: string;
  policy_details?: string | null;
}

export type ReminderStatus = 'upcoming' | 'overdue' | 'completed';

export interface Reminder {
  id: number;
  user_id: number;
  purchase_id: number | null;
  warranty_id: number | null;
  return_policy_id: number | null;
  title: string;
  description: string | null;
  reminder_date: string;
  is_completed: boolean;
  is_auto_generated: boolean;
  source_type: string | null;
  interval_days: number | null;
  notification_status: 'pending' | 'delivered' | 'dismissed';
  notified_at: string | null;
  created_at: string;
  updated_at: string;
  status: ReminderStatus;
  merchant_name: string | null;
}

export interface ReminderListResponse {
  items: Reminder[];
  total: number;
  page: number;
  page_size: number;
}

export interface ReminderPayload {
  title: string;
  description?: string | null;
  reminder_date: string;
  purchase_id?: number | null;
  warranty_id?: number | null;
  return_policy_id?: number | null;
}

export interface ReminderUpdatePayload {
  title?: string;
  description?: string | null;
  reminder_date?: string;
  is_completed?: boolean;
  notification_status?: 'pending' | 'delivered' | 'dismissed';
  purchase_id?: number | null;
  warranty_id?: number | null;
  return_policy_id?: number | null;
}

export type SearchResultType = 'purchase' | 'receipt';

export interface SearchResultItem {
  result_type: SearchResultType;
  id: number;
  title: string;
  relevant_date: string | null;
  amount: string | null;
  currency: string | null;
  match_context: string | null;
  category_name: string | null;
  category_color: string | null;
  processing_status: string | null;
  review_status: string | null;
  linked_purchase_id: number | null;
  relevance_score: number;
}

export interface SearchResponse {
  query: string;
  type: 'all' | 'receipts' | 'purchases';
  items: SearchResultItem[];
  total: number;
  page: number;
  page_size: number;
}

export interface AnomalyItem {
  anomaly_type: string;
  severity: 'low' | 'medium' | 'high';
  currency: string;
  purchase_id: number | null;
  category_id: number | null;
  category_name: string | null;
  merchant_name: string | null;
  observed_amount: string;
  baseline_amount: string;
  deviation_ratio: string;
  purchase_date: string | null;
  explanation: string;
}

export interface AnomaliesResponse {
  anomalies: AnomalyItem[];
  total: number;
  has_sufficient_data: boolean;
  insufficient_data_reason: string | null;
  disclaimer: string;
}

export interface InsightItem {
  insight_type: string;
  currency: string;
  title: string;
  summary: string;
  metrics: Record<string, string | number | null>;
}

export interface MonthChangeItem {
  currency: string;
  current_month_total: string;
  previous_month_total: string;
  change_amount: string;
  change_percent: string | null;
  comparison_note: string;
}

export interface CategoryChangeItem {
  category_id: number | null;
  category_name: string;
  color: string;
  currency: string;
  current_month_total: string;
  previous_month_total: string;
  change_amount: string;
  change_percent: string | null;
}

export interface MerchantChangeItem {
  merchant_name: string;
  currency: string;
  current_month_total: string;
  previous_month_total: string;
  change_amount: string;
  change_percent: string | null;
}

export interface RecurringPatternItem {
  merchant_name: string;
  currency: string;
  occurrence_count: number;
  average_amount: string;
  average_interval_days: number;
  last_purchase_date: string;
}

export interface InsightsResponse {
  insights: InsightItem[];
  month_changes: MonthChangeItem[];
  top_categories: CategorySpendingItem[];
  top_merchants: MerchantSpendingItem[];
  category_changes: CategoryChangeItem[];
  merchant_changes: MerchantChangeItem[];
  recurring_patterns: RecurringPatternItem[];
  highest_transactions: Purchase[];
  has_sufficient_data: boolean;
  insufficient_data_reason: string | null;
}

export interface IntelligenceOverviewResponse extends InsightsResponse {
  currency_summaries: CurrencySummary[];
  anomalies: AnomalyItem[];
  disclaimer: string;
}
