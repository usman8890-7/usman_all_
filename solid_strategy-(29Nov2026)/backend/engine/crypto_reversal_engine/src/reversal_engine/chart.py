import matplotlib.pyplot as plt

def plot_setup(df,signal,swings=None,save=None):
    fig,ax=plt.subplots(figsize=(14,7)); ax.plot(df.index,df.close,label='Close')
    if swings:
        for s in swings:
            ax.scatter(df.index[s.index],s.body_price); ax.annotate(s.label or s.kind,(df.index[s.index],s.body_price))
    ax.axhline(signal.entry,linestyle='--',label='Entry'); ax.axhline(signal.stop_loss,linestyle='--',label='SL'); ax.axhline(signal.take_profit,linestyle='--',label='TP')
    ax.set_title(f'{signal.pattern.value} / {signal.condition_id}'); ax.legend(); fig.tight_layout()
    if save: fig.savefig(save,dpi=160); plt.close(fig)
    return fig
