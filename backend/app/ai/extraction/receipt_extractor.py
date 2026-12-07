import re
from dataclasses import dataclass
from datetime import date, datetime, time
from decimal import Decimal, InvalidOperation
from typing import Any


@dataclass
class ExtractedReceiptData:
    merchant_name: str | None = None
    merchant_address: str | None = None
    merchant_phone: str | None = None
    receipt_date: date | None = None
    receipt_time: time | None = None
    invoice_number: str | None = None
    subtotal: Decimal | None = None
    tax_amount: Decimal | None = None
    discount_amount: Decimal | None = None
    total_amount: Decimal | None = None
    currency: str | None = None
    payment_method: str | None = None
    extracted_line_items: list[dict[str, Any]] | None = None
    uncertain_fields: list[str] | None = None


class ReceiptExtractor:
    """Rule-based receipt information extractor."""

    DATE_PATTERNS = [
        (r"\b(\d{4}-\d{2}-\d{2})\b", "%Y-%m-%d"),
        (r"\b(\d{2}/\d{2}/\d{4})\b", "%d/%m/%Y"),
        (r"\b(\d{2}-\d{2}-\d{4})\b", "%d-%m-%Y"),
        (r"\b(\d{2}/\d{2}/\d{2})\b", "%d/%m/%y"),
    ]
    TIME_PATTERN = re.compile(r"\b(\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM|am|pm)?)\b")
    PHONE_PATTERN = re.compile(r"(?:tel|ph|phone|mob|mobile)?[:\s]*(\+?\d[\d\s\-()]{7,15}\d)", re.I)
    INVOICE_PATTERN = re.compile(
        r"(?:invoice|inv|receipt|bill|order)\s*(?:no|num|number|#|:)?\s*[:#-]?\s*([A-Z0-9\-/]{4,24})",
        re.I,
    )

    @classmethod
    def extract(cls, raw_text: str) -> ExtractedReceiptData:
        lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
        uncertain: list[str] = []

        merchant_name = cls._extract_merchant(lines)
        if not merchant_name:
            uncertain.append("merchant_name")

        merchant_phone = cls._extract_phone(raw_text)
        merchant_address = cls._extract_address(lines)
        receipt_date = cls._extract_date(raw_text)
        if not receipt_date:
            uncertain.append("receipt_date")

        receipt_time = cls._extract_time(raw_text)
        invoice_number = cls._extract_invoice(raw_text)
        currency = cls._detect_currency(raw_text)
        payment_method = cls._detect_payment_method(raw_text)

        subtotal = cls._extract_amount(lines, ["subtotal", "sub total", "sub-total", "taxable value"])
        tax_amount = cls._extract_amount(lines, ["tax", "gst", "cgst", "sgst", "igst", "vat", "hst"])
        discount_amount = cls._extract_amount(lines, ["discount", "disc", "savings", "promo"])
        total_amount = cls._extract_amount(
            lines, ["grand total", "total amount", "net payable", "amount payable", "total"]
        )
        if total_amount is None:
            uncertain.append("total_amount")

        line_items = cls._extract_line_items(lines)

        return ExtractedReceiptData(
            merchant_name=merchant_name,
            merchant_address=merchant_address,
            merchant_phone=merchant_phone,
            receipt_date=receipt_date,
            receipt_time=receipt_time,
            invoice_number=invoice_number,
            subtotal=subtotal,
            tax_amount=tax_amount,
            discount_amount=discount_amount,
            total_amount=total_amount,
            currency=currency,
            payment_method=payment_method,
            extracted_line_items=line_items,
            uncertain_fields=uncertain,
        )

    @staticmethod
    def _extract_merchant(lines: list[str]) -> str | None:
        skip_keywords = (
            "receipt", "invoice", "tax", "gstin", "date", "bill", "cash memo",
            "welcome", "http", "www.", "@", "tel:", "phone", "order",
        )
        for line in lines[:6]:
            lower = line.lower()
            if len(line) >= 3 and not re.match(r"^[\d\W]+$", line):
                if not any(k in lower for k in skip_keywords):
                    return line[:200]
        return None

    @classmethod
    def _extract_phone(cls, text: str) -> str | None:
        match = cls.PHONE_PATTERN.search(text)
        return match.group(1).strip()[:40] if match else None

    @staticmethod
    def _extract_address(lines: list[str]) -> str | None:
        addr_lines = []
        for line in lines[1:7]:
            if any(
                k in line.lower()
                for k in ("street", "st,", "road", "rd", "ave", "blvd", "nagar", "marg", "pin", "zip")
            ):
                addr_lines.append(line)
        return ", ".join(addr_lines) if addr_lines else None

    @classmethod
    def _extract_date(cls, text: str) -> date | None:
        for pattern, fmt in cls.DATE_PATTERNS:
            for match in re.finditer(pattern, text):
                try:
                    return datetime.strptime(match.group(1), fmt).date()
                except ValueError:
                    continue
        return None

    @classmethod
    def _extract_time(cls, text: str) -> time | None:
        match = cls.TIME_PATTERN.search(text)
        if not match:
            return None
        raw = match.group(1).strip().upper()
        for fmt in ("%I:%M %p", "%I:%M:%S %p", "%H:%M:%S", "%H:%M"):
            try:
                return datetime.strptime(raw, fmt).time()
            except ValueError:
                continue
        return None

    @classmethod
    def _extract_invoice(cls, text: str) -> str | None:
        match = cls.INVOICE_PATTERN.search(text)
        return match.group(1).strip()[:100] if match else None

    @staticmethod
    def _detect_currency(text: str) -> str | None:
        if "₹" in text or re.search(r"\b(INR|Rs\.?)\b", text, re.I):
            return "INR"
        if "$" in text or re.search(r"\bUSD\b", text, re.I):
            return "USD"
        if "€" in text or re.search(r"\bEUR\b", text, re.I):
            return "EUR"
        if "£" in text or re.search(r"\bGBP\b", text, re.I):
            return "GBP"
        return None

    @staticmethod
    def _detect_payment_method(text: str) -> str | None:
        lower = text.lower()
        if any(k in lower for k in ("upi", "gpay", "phonepe", "paytm", "bhim")):
            return "UPI"
        if any(k in lower for k in ("visa", "mastercard", "rupay", "credit card", "debit card", "card")):
            return "Card"
        if "cash" in lower:
            return "Cash"
        return None

    @staticmethod
    def _parse_decimal(raw: str) -> Decimal | None:
        cleaned = raw.replace(",", "").strip()
        try:
            return Decimal(cleaned).quantize(Decimal("0.01"))
        except InvalidOperation:
            return None

    @classmethod
    def _extract_amount(cls, lines: list[str], keywords: list[str]) -> Decimal | None:
        amount_re = re.compile(r"([₹$€£]?\s*\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)")
        kw_pattern = re.compile(r"\b(?:" + "|".join(re.escape(k) for k in keywords) + r")\b", re.I)
        for line in reversed(lines):
            if kw_pattern.search(line):
                matches = amount_re.findall(line)
                if matches:
                    val = re.sub(r"[₹$€£\s]", "", matches[-1])
                    parsed = cls._parse_decimal(val)
                    if parsed is not None:
                        return parsed
        return None

    @classmethod
    def _extract_line_items(cls, lines: list[str]) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        item_re = re.compile(r"^(.+?)\s+(\d+(?:\.\d{1,2})?)\s+[x×*]?\s*[₹$€£]?\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)$")
        skip_words = ("total", "subtotal", "tax", "gst", "discount", "change", "cash", "upi", "card")

        for line in lines:
            if any(w in line.lower() for w in skip_words):
                continue
            m = item_re.match(line)
            if m:
                desc = m.group(1).strip()[:255]
                qty = cls._parse_decimal(m.group(2)) or Decimal("1.00")
                total = cls._parse_decimal(m.group(3))
                if total is not None:
                    unit_price = (total / qty).quantize(Decimal("0.01")) if qty > 0 else total
                    items.append(
                        {
                            "description": desc,
                            "quantity": str(qty),
                            "unit_price": str(unit_price),
                            "total": str(total),
                        }
                    )
        return items
