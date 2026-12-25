import os

# Disable Redis for unit tests to ensure memory-based isolation
os.environ["REDIS_URL"] = ""
