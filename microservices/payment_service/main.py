from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import logging
import random
import time
from shared.telemetry import setup_telemetry

app = FastAPI(title="Payment Service")
setup_telemetry(app, "payment-service")
logger = logging.getLogger("uvicorn.error")

class PaymentRequest(BaseModel):
    user_id: str
    amount: float
    credit_card: str

@app.post("/payment/process")
async def process_payment(request: PaymentRequest):
    logger.info(f"Processing payment of ${request.amount} for user {request.user_id}")
    
    # Simulate processing delay
    time.sleep(0.5)
    
    # Simulate payment failure (10% chance)
    if random.random() < 0.1:
        logger.error(f"Payment declined for user {request.user_id}")
        raise HTTPException(status_code=400, detail="Payment declined by bank")
        
    logger.info(f"Payment successful for user {request.user_id}")
    return {"status": "success", "transaction_id": f"txn_{int(time.time())}"}

@app.get("/health")
async def health_check():
    return {"status": "healthy"}
