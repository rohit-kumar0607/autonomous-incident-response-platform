from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import httpx
import logging
import os
from shared.telemetry import setup_telemetry

app = FastAPI(title="Order Service")
setup_telemetry(app, "order-service")
logger = logging.getLogger("uvicorn.error")

# Service URLs (configurable via environment variables)
USER_SERVICE_URL = os.getenv("USER_SERVICE_URL", "http://localhost:8001")
INVENTORY_SERVICE_URL = os.getenv("INVENTORY_SERVICE_URL", "http://localhost:8002")
PAYMENT_SERVICE_URL = os.getenv("PAYMENT_SERVICE_URL", "http://localhost:8003")

class OrderRequest(BaseModel):
    user_id: str
    item_id: str
    quantity: int
    credit_card: str

@app.post("/orders/place")
async def place_order(order: OrderRequest):
    logger.info(f"Received order request: {order}")
    
    async with httpx.AsyncClient() as client:
        # 1. Verify User
        logger.info("Validating user...")
        user_res = await client.get(f"{USER_SERVICE_URL}/users/{order.user_id}")
        if user_res.status_code != 200:
            logger.error("User validation failed")
            raise HTTPException(status_code=400, detail="Invalid user")
            
        # 2. Check Inventory
        logger.info("Checking inventory...")
        inv_res = await client.get(f"{INVENTORY_SERVICE_URL}/inventory/{order.item_id}")
        if inv_res.status_code != 200 or not inv_res.json().get("in_stock"):
            logger.error("Inventory check failed or out of stock")
            raise HTTPException(status_code=400, detail="Item out of stock")
            
        # 3. Process Payment (Assuming price is $99.99 for dummy data)
        logger.info("Processing payment...")
        payment_payload = {
            "user_id": order.user_id,
            "amount": 99.99 * order.quantity,
            "credit_card": order.credit_card
        }
        pay_res = await client.post(f"{PAYMENT_SERVICE_URL}/payment/process", json=payment_payload)
        if pay_res.status_code != 200:
            logger.error("Payment failed")
            raise HTTPException(status_code=400, detail="Payment processing failed")
            
        # 4. Deduct Inventory
        logger.info("Deducting inventory...")
        deduct_res = await client.post(f"{INVENTORY_SERVICE_URL}/inventory/{order.item_id}/deduct?amount={order.quantity}")
        if deduct_res.status_code != 200:
            logger.error("Failed to deduct inventory")
            # In a real system, we'd need a saga pattern to refund payment here!
            raise HTTPException(status_code=500, detail="Inventory deduction failed")
            
    logger.info("Order placed successfully")
    return {"status": "success", "order_id": "ord_789", "message": "Order fulfilled"}

@app.get("/health")
async def health_check():
    return {"status": "healthy"}
