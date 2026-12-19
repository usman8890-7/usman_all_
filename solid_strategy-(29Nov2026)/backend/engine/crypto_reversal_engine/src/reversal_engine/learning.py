import pandas as pd

def summarize(trades):
    rows=[]
    for t in trades:
        s=t.signal; rows.append({'pattern':s.pattern.value,'condition_id':s.condition_id,'r_multiple':t.r_multiple,'reason':t.reason,'matched_conditions':s.evidence.get('matched_conditions',[])})
    df=pd.DataFrame(rows)
    if df.empty:return df
    return df.groupby(['pattern','condition_id']).agg(trades=('r_multiple','size'),win_rate=('r_multiple',lambda x:(x>0).mean()),total_r=('r_multiple','sum'),avg_r=('r_multiple','mean')).reset_index()
