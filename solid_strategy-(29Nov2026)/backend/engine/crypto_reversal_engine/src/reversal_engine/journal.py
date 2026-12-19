import json
from dataclasses import asdict
from pathlib import Path
class Journal:
    def __init__(self,path='data/trades.jsonl'): self.path=Path(path); self.path.parent.mkdir(parents=True,exist_ok=True)
    def append(self,record):
        with self.path.open('a',encoding='utf8') as f:f.write(json.dumps(record,default=str)+'\n')
