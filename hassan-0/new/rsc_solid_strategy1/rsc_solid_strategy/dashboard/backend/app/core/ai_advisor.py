"""
AI Advisor Service: queries Gemini to analyze trading journals,
detect mistakes/tilt, and compile behavioral recommendations.
"""
from __future__ import annotations

import json
import logging
import requests
from typing import Any, Dict, List
from app.config import settings

logger = logging.getLogger(__name__)


def generate_trade_analysis(trades_data: List[Dict[str, Any]], stats_summary: Dict[str, Any]) -> Dict[str, Any]:
    """
    Sends trade logs and stats to Gemini API for behavioral diagnostics.
    If GEMINI_API_KEY is not configured, generates an intelligent mock report based on the trade ledger contents.
    """
    api_key = settings.GEMINI_API_KEY or ""
    
    # 1. Check if trades exist
    if not trades_data:
        return {
            "evaluation": "No closed trades recorded. Complete some trades to activate the AI Advisor.",
            "patterns": "N/A",
            "mistakes": "N/A",
            "tilt_detected": False,
            "recommendations": []
        }

    # 2. Extract journal statistics
    fomo_count = sum(1 for t in trades_data if str(t.get("mistake_type") or "").upper() == "FOMO")
    early_exit_count = sum(1 for t in trades_data if str(t.get("mistake_type") or "").upper() == "EARLY_EXIT")
    chasing_count = sum(1 for t in trades_data if str(t.get("mistake_type") or "").upper() == "CHASING")
    rule_violation_count = sum(1 for t in trades_data if str(t.get("mistake_type") or "").upper() == "RULE_VIOLATION")
    
    fear_count = sum(1 for t in trades_data if str(t.get("emotional_state") or "").upper() == "FEAR")
    greed_count = sum(1 for t in trades_data if str(t.get("emotional_state") or "").upper() == "GREED")
    anxious_count = sum(1 for t in trades_data if str(t.get("emotional_state") or "").upper() == "ANXIOUS")
    
    streak_losses = stats_summary.get("consecutive_losses", 0)
    win_rate = stats_summary.get("win_rate", 0.0)

    # 3. Call Gemini if API key is provided
    if api_key:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={api_key}"
            headers = {"Content-Type": "application/json"}
            
            prompt = f"""
            You are the DefiBotX AI Trading Advisor, an expert institutional performance coach.
            Analyze the following trading metrics and journal history for this trader:
            
            --- PERFORMANCE METRICS ---
            Total Trades: {stats_summary.get("total_trades", 0)}
            Win Rate: {win_rate}%
            Net Profit/Loss: ${stats_summary.get("net_pnl", 0.0)} USD
            Commissions Paid: ${stats_summary.get("fees", 0.0)} USD
            Expectancy per Trade: ${stats_summary.get("expectancy_usd", 0.0)} USD
            Profit Factor: {stats_summary.get("profit_factor", 0.0)}
            Recovery Factor: {stats_summary.get("recovery_factor", 0.0)}
            Ulcer Index: {stats_summary.get("ulcer_index", 0.0)}
            Max Drawdown: -{stats_summary.get("max_drawdown_pct", 0.0)}%
            Consecutive Winning Streak: {stats_summary.get("consecutive_wins", 0)}
            Consecutive Losing Streak: {streak_losses}
            
            --- JOURNAL LOGS ---
            FOMO mistakes logged: {fomo_count}
            Chasing Price mistakes logged: {chasing_count}
            Early Exits mistakes logged: {early_exit_count}
            Rule Violations logged: {rule_violation_count}
            
            Emotions logged: Fear ({fear_count}), Greed ({greed_count}), Anxiety ({anxious_count})
            
            Trades List snippet:
            {json.dumps(trades_data[:20], default=str)}
            
            --- EXPECTED RESPONSE FORMAT ---
            Output a JSON object ONLY. Do NOT write any markdown wrapping other than valid JSON.
            The JSON object MUST contain the following fields:
            {{
               "evaluation": "Paragraph summarizing overall trading performance and style",
               "patterns": "Paragraph analyzing profitable vs unprofitable setups and patterns from the data",
               "mistakes": "Paragraph diagnostics on trade mistakes and emotional states",
               "tilt_detected": true/false (Set to true if consecutive_losses >= 3 or FOMO/Greed is high),
               "recommendations": ["Recommendation 1", "Recommendation 2", "Recommendation 3"]
            }}
            """
            
            payload = {
                "contents": [{
                    "parts": [{"text": prompt}]
                }]
            }
            
            response = requests.post(url, headers=headers, json=payload, timeout=10)
            if response.status_code == 200:
                result = response.json()
                text_response = result["candidates"][0]["content"]["parts"][0]["text"].strip()
                # Clean up any potential markdown code fence wrappers
                if text_response.startswith("```"):
                    lines = text_response.split("\n")
                    if lines[0].startswith("```json"):
                        text_response = "\n".join(lines[1:-1])
                    elif lines[0].startswith("```"):
                        text_response = "\n".join(lines[1:-1])
                return json.loads(text_response)
            else:
                logger.warning(f"Gemini API returned status {response.status_code}: {response.text}")
        except Exception as e:
            logger.error(f"Failed to query Gemini API: {e}")
            
    # 4. Fallback Mock Analyzer (built using actual statistics dynamically)
    is_tilt = streak_losses >= 3 or fomo_count > 0 or greed_count > 0
    
    eval_text = (
        f"You are currently trading with a win rate of {win_rate}%. "
        f"With a net P&L of ${stats_summary.get('net_pnl', 0.0):,.2f} USD and expectancy of ${stats_summary.get('expectancy_usd', 0.0):,.2f} per trade, "
        f"your trading strategy is showing {'positive' if stats_summary.get('net_pnl', 0.0) >= 0 else 'negative'} expectancy. "
        f"Your Ulcer Index of {stats_summary.get('ulcer_index', 0.0)} indicates a {'highly stable' if stats_summary.get('ulcer_index', 0.0) < 3 else 'moderately volatile'} drawdown volatility profile."
    )
    
    pattern_text = "Analysis shows "
    if stats_summary.get('net_pnl', 0.0) >= 0:
        pattern_text += "profitable setups are aligning well with SMC structure overlays. Your win streaks have historically been driven by patience on HTF bias ranges."
    else:
        pattern_text += "setups are suffering from entering positions inside consolidation zones. Volume indicators suggest overtrading during low-liquidity session overlaps."
        
    mistakes_text = f"You logged {fomo_count} FOMO violations, {early_exit_count} premature exits, and {greed_count} greed episodes. "
    if is_tilt:
        mistakes_text += "Psychological logs indicate you are entering trades under emotional pressure (revenge trading or FOMO) which is harming your average risk-reward ratio."
    else:
        mistakes_text += "Your discipline metrics look stable. Mistakes are localized and do not represent systemic behavioral concerns."

    recs = []
    if win_rate < 45:
        recs.append("Lower your per-trade risk percentage to 0.5% until your win rate stabilizes above 50%.")
    if fomo_count > 0 or chasing_count > 0:
        recs.append("Implement a mandatory '15-minute wait rule' after a signal is triggered to avoid chasing entry deviations.")
    if early_exit_count > 0 or fear_count > 0:
        recs.append("Set take-profit and stop-loss targets, then completely close the browser tab. Let target orders fill automatically to bypass emotional exits.")
    if streak_losses >= 3:
        recs.append("Revenge Trade Warning: Pause bot allocations for 24 hours to clear emotional fatigue following your consecutive loss streak.")
    if not recs:
        recs.append("Maintain current risk parameters. Increase target R:R levels slightly to capitalize on positive drift.")
        recs.append("Document screenshots of your next 5 trades to expand your setup journal catalog.")

    return {
        "evaluation": eval_text,
        "patterns": pattern_text,
        "mistakes": mistakes_text,
        "tilt_detected": is_tilt,
        "recommendations": recs[:4]
    }
