def rr_target(entry,stop,rr): return entry+(entry-stop)*rr
def validate_plan(entry,stop,target):
    return stop<entry<target
