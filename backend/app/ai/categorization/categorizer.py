from typing import Iterable

DEFAULT_CATEGORIES: list[tuple[str, str]] = [
    ("Groceries", "#10b981"),
    ("Food & Dining", "#f59e0b"),
    ("Shopping", "#6366f1"),
    ("Transportation", "#0ea5e9"),
    ("Healthcare", "#ef4444"),
    ("Entertainment", "#ec4899"),
    ("Utilities", "#8b5cf6"),
    ("Education", "#14b8a6"),
    ("Travel", "#3b82f6"),
    ("Personal Care", "#f97316"),
    ("Other", "#64748b"),
]

CATEGORY_KEYWORDS: dict[str, tuple[str, ...]] = {
    "Groceries": (
        "whole foods", "trader joe", "walmart", "kroger", "aldi", "costco", "bigbasket",
        "blinkit", "zepto", "dmart", "reliance fresh", "supermarket", "grocery", "mart",
        "milk", "bread", "vegetables", "fruits", "produce",
    ),
    "Food & Dining": (
        "cafe", "coffee", "starbucks", "restaurant", "bistro", "pizza", "burger",
        "swiggy", "zomato", "mcdonald", "kfc", "domino", "subway", "bakery", "diner", "bar",
    ),
    "Transportation": (
        "uber", "lyft", "ola", "rapido", "shell", "chevron", "exxon", "hpcl", "bpcl",
        "indian oil", "petrol", "diesel", "fuel", "gas station", "metro", "transit", "parking", "toll",
    ),
    "Healthcare": (
        "pharmacy", "cvs", "walgreens", "apollo", "medplus", "1mg", "pharmeasy",
        "clinic", "hospital", "dental", "medical", "doctor", "health", "medicine",
    ),
    "Shopping": (
        "amazon", "flipkart", "myntra", "target", "best buy", "apple store", "ikea",
        "zara", "h&m", "uniqlo", "mall", "electronics", "clothing", "apparel", "retail",
    ),
    "Entertainment": (
        "netflix", "spotify", "cinema", "pvr", "inox", "amc", "movie", "theater",
        "theatre", "concert", "gaming", "steam", "playstation", "xbox", "bookmyshow",
    ),
    "Utilities": (
        "electric", "electricity", "water", "internet", "broadband", "airtel", "jio",
        "verizon", "at&t", "comcast", "t-mobile", "utility", "gas bill", "recharge",
    ),
    "Education": (
        "udemy", "coursera", "university", "college", "school", "tuition", "books",
        "bookstore", "stationery", "exam", "academy",
    ),
    "Travel": (
        "airline", "airways", "indigo", "air india", "delta", "united", "hotel",
        "marriott", "hilton", "airbnb", "makemytrip", "booking.com", "expedia", "flight", "irctc",
    ),
    "Personal Care": (
        "salon", "spa", "barber", "nykaa", "sephora", "ulta", "cosmetics", "skincare", "gym", "fitness",
    ),
}


class ExpenseCategorizer:
    """Modular rule-based expense categorizer."""

    @classmethod
    def suggest_category_name(
        cls,
        merchant_name: str | None = None,
        item_descriptions: Iterable[str] = (),
        notes: str | None = None,
    ) -> str:
        text_parts = [merchant_name or "", notes or "", *item_descriptions]
        combined = " ".join(part.lower() for part in text_parts if part)
        if not combined.strip():
            return "Other"

        best_category = "Other"
        best_score = 0

        for category, keywords in CATEGORY_KEYWORDS.items():
            score = sum(1 for kw in keywords if kw in combined)
            if score > best_score:
                best_score = score
                best_category = category

        return best_category
