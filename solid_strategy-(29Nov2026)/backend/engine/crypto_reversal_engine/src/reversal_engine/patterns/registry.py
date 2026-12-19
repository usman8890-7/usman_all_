from .double_bottom.conditions import build as db
from .inverted_hs.conditions import build as ihs
from .generic import build_generic

def build_conditions(cfg):
    out = []
    enabled = cfg.get('patterns', {})
    if enabled.get('inverted_head_shoulders', {}).get('enabled', True):
        out += ihs(cfg.get('conditions', {}))
    if enabled.get('double_bottom', {}).get('enabled', True):
        out += db(cfg.get('conditions', {}))
    for key, prefix in [('triple_bottom', 'TB'), ('falling_wedge', 'FW'), ('bullish_pennant', 'BP')]:
        if enabled.get(key, {}).get('enabled', False):
            ids = enabled.get(key, {}).get('conditions', [])
            out += build_generic(key, ids or [prefix + '_001'], cfg.get('conditions', {}))
    return out

