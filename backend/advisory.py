"""
Deterministic Vernacular Advisory Card Builder (Hindi + English)
No LLM hallucination in the math — consumes exact Engine 1 & Engine 3 outputs.
"""

from __future__ import annotations

from typing import Any, Dict


def build_farmer_advisory(lot: Dict[str, Any]) -> Dict[str, Any]:
    rsl = lot["rsl_days"]
    ari = lot["ari_score"]
    action = lot["best_action"]
    channel = lot["best_channel"]
    gain = int(round(lot["gain_vs_fifo_inr"]))
    net_per_kg = round(lot["expected_net_qtl"] / 100.0, 2)
    sugar_pct = int(round(lot["sugar_spike_risk"] * 100))

    if channel == "B2B Dehydration / Starch":
        action_hi = "तुरंत B2B प्रोसेसिंग / डिहाइड्रेशन खरीदार को भेजें"
        action_en = "Divert immediately to B2B Dehydration / Starch buyer"
    elif action == "Sell Now":
        action_hi = f"इस सप्ताह {channel} मंडी में बिक्री करें"
        action_en = f"Sell this week at {channel} mandi"
    else:
        days_label = action.replace("Hold ", "").replace("d", "")
        action_hi = f"{days_label} दिन तक सुरक्षित रखें, फिर {channel} मंडी भेजें"
        action_en = f"Hold {days_label} days, then dispatch to {channel}"

    urgency_hi = "अति-आवश्यक चेतावनी" if ari >= 72 else "निगरानी सूचना" if ari >= 50 else "सुरक्षित स्थिति"

    hindi_text = (
        f"नमस्ते {lot['farmer_name']} जी ({lot['block']}, आगरा)। "
        f"SheetSetu अलर्ट [{urgency_hi}]: आपका लॉट {lot['lot_id']} ({lot['variety']}, {lot['bags_50kg']} बोरी) "
        f"अभी लगभग {int(round(rsl))} दिन तक सही रहेगा। "
        f"मीठापन (शुगर) जोखिम {sugar_pct}% है और ग्रेड {lot['grade']} है। "
        f"सर्वोत्तम सलाह: {action_hi}। "
        f"अनुमानित शुद्ध भाव: ₹{net_per_kg}/किलो। "
        f"नवंबर तक इंतज़ार की तुलना में संभावित बचत: ₹{gain:,}।"
    )

    english_text = (
        f"Namaste {lot['farmer_name']} ({lot['block']}, Agra). "
        f"SheetSetu [{lot['status']}]: Lot {lot['lot_id']} ({lot['variety']}, {lot['bags_50kg']} bags) "
        f"has ~{int(round(rsl))} days viable shelf-life, {sugar_pct}% sugar-spike risk, grade {lot['grade']}. "
        f"Recommended action: {action_en}. "
        f"Projected net margin: ₹{net_per_kg}/kg. "
        f"Est. gain vs. holding blindly to expiry: ₹{gain:,}."
    )

    return {
        "lot_id": lot["lot_id"],
        "farmer_name": lot["farmer_name"],
        "farmer_phone": lot["farmer_phone"],
        "block": lot["block"],
        "urgency": lot["status"],
        "hindi_text": hindi_text,
        "english_text": english_text,
        "whatsapp_preview": hindi_text,
        "estimated_gain_inr": gain,
        "tts_lang": "hi-IN",
    }
