# Condition Development Contract

Every condition is an independent module. A condition must answer:
1. What market regime is required?
2. What body-to-body swing sequence must exist?
3. Which wick information is allowed?
4. What invalidates the formation?
5. What exact candle/body event triggers entry?
6. Is entry market or retest/limit?
7. Where is this condition's SL?
8. How is TP calculated?
9. What evidence is drawn/saved for audit?

Conditions are OR-combined inside each pattern. Multiple matches on the same candle create one signal with all matched condition IDs in evidence.

Do not use future candles in a live decision. Confirmed pivots are delayed by the right-window in the structure engine.
