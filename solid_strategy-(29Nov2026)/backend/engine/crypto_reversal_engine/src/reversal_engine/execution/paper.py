class PaperBroker:
    def __init__(self): self.orders=[]; self.positions=[]
    def buy_market(self,symbol,amount,price): self.positions.append({'symbol':symbol,'amount':amount,'entry':price,'status':'open'}); return self.positions[-1]
    def buy_limit(self,symbol,amount,price): self.orders.append({'type':'limit_buy','symbol':symbol,'amount':amount,'price':price}); return self.orders[-1]
