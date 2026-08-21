import os
import redis

# Connect to our Redis container using the environment variable
REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")

# Create a single Redis client instance shared across the application.
# decode_responses=True means Redis returns Python strings, not raw bytes.
redis_client = redis.from_url(REDIS_URL, decode_responses=True)


def acquire_lock(service_name: str, ttl_seconds: int = 600) -> bool:
    """
    Attempts to set a lock key in Redis for a given service.

    How it works:
    - Redis `SET key value NX EX ttl` sets the key ONLY IF it does NOT exist (NX).
    - If the key already exists (another incident is active), Redis returns None.
    - The key auto-expires after `ttl_seconds` seconds (EX), even if we forget to release it.

    Returns:
        True  → Lock acquired. We are the first to detect this incident. Proceed!
        False → Lock already exists. Another incident is already active. Ignore this alert.
    """
    lock_key = f"incident_lock:{service_name}"
    result = redis_client.set(lock_key, "locked", nx=True, ex=ttl_seconds)
    return result is not None


def release_lock(service_name: str):
    """
    Manually releases the lock before TTL expires.
    Called when an incident is successfully resolved.
    """
    lock_key = f"incident_lock:{service_name}"
    redis_client.delete(lock_key)


def is_locked(service_name: str) -> bool:
    """
    Checks if an incident lock is currently active for a service.
    """
    lock_key = f"incident_lock:{service_name}"
    return redis_client.exists(lock_key) == 1
