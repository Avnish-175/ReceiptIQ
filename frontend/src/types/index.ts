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
