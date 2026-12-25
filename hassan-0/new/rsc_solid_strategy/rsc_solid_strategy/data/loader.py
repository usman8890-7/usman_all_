import os
import pandas as pd


def load_csv(path):
    path_str = str(path)
    if path_str.endswith(".csv"):
        pkl_path = path_str[:-4] + ".pkl"
    elif path_str.endswith(".pkl"):
        pkl_path = path_str
    else:
        pkl_path = path_str + ".pkl"

    if os.path.exists(pkl_path):
        try:
            return pd.read_pickle(pkl_path)
        except Exception:
            pass

    if path_str.endswith(".pkl"):
        raise ValueError(f"Pickle file '{path_str}' could not be loaded.")

    df = pd.read_csv(path)
    df["timestamp"] = pd.to_datetime(df["timestamp"])
    
    try:
        df.to_pickle(pkl_path)
    except Exception:
        pass
        
    return df
