# ai_evaluator.py - AI Bid Scoring & Anomaly Detection for SmartDealX
# No external ML libraries needed - uses weighted scoring algorithm


def evaluate_bid(bid, all_bids: list, vendor_rating: float = 2.5) -> float:
    """
    Scores a bid from 0 to 100 using three weighted factors:
      - Price score     40%  (lower bid amount = higher score)
      - Delivery score  30%  (fewer days = higher score)
      - Vendor rating   30%  (higher past rating = higher score)

    Returns a float 0.0 – 100.0
    """
    if not all_bids or len(all_bids) == 0:
        return 50.0

    amounts = [b.amount for b in all_bids]
    days    = [b.delivery_days for b in all_bids]

    min_amt, max_amt   = min(amounts), max(amounts)
    min_days, max_days = min(days),    max(days)

    # Avoid division by zero when all bids have same value
    amt_range  = max_amt  - min_amt  or 1
    days_range = max_days - min_days or 1

    # Invert: lower price & fewer days = better score
    price_score    = 1.0 - (bid.amount        - min_amt)  / amt_range
    delivery_score = 1.0 - (bid.delivery_days - min_days) / days_range
    rating_score   = (vendor_rating or 2.5) / 5.0

    total = (price_score * 0.40 + delivery_score * 0.30 + rating_score * 0.30) * 100
    return round(total, 2)


def detect_anomaly(bid, all_bids: list) -> bool:
    """
    Flags a bid as anomalous if its amount is less than 30% of the average.
    Suspiciously low bids may indicate fraud or inability to deliver.
    """
    if not all_bids or len(all_bids) <= 1:
        return False

    avg = sum(b.amount for b in all_bids) / len(all_bids)
    return bid.amount < avg * 0.30


def score_label(score: float) -> str:
    """Returns a human-readable label for the AI score."""
    if score >= 75:
        return "Excellent"
    elif score >= 55:
        return "Good"
    elif score >= 35:
        return "Average"
    else:
        return "Poor"


def re_score_all_bids(bids: list) -> list:
    """
    Re-scores all bids for a tender after a new bid is added.
    Returns list of (bid, new_score, is_anomaly) tuples.
    """
    results = []
    for bid in bids:
        vp = bid.vendor.vendor_profile if bid.vendor else None
        vr = vp.rating if vp else 2.5
        score    = evaluate_bid(bid, bids, vr)
        anomaly  = detect_anomaly(bid, bids)
        results.append((bid, score, anomaly))
    return results