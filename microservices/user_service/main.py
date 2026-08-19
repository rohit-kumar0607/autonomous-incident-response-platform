from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import logging
from shared.telemetry import setup_telemetry

app = FastAPI(title="User Service")
setup_telemetry(app, "user-service")
logger = logging.getLogger("uvicorn.error")

class User(BaseModel):
    user_id: str
    name: str
    email: str

# Dummy database
USERS = {
    "user123": User(user_id="user123", name="Alice Smith", email="alice@example.com"),
    "user456": User(user_id="user456", name="Bob Jones", email="bob@example.com")
}

@app.get("/users/{user_id}", response_model=User)
async def get_user(user_id: str):
    logger.info(f"Fetching details for user: {user_id}")
    user = USERS.get(user_id)
    if not user:
        logger.warning(f"User not found: {user_id}")
        raise HTTPException(status_code=404, detail="User not found")
    return user

@app.get("/health")
async def health_check():
    return {"status": "healthy"}
