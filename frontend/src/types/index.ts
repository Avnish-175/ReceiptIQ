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
