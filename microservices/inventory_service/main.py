from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import logging
from shared.telemetry import setup_telemetry

app = FastAPI(title="Inventory Service")
setup_telemetry(app, "inventory-service")
logger = logging.getLogger("uvicorn.error")

class Item(BaseModel):
    item_id: str
    stock: int

# Dummy database
INVENTORY = {
    "item001": 100,
    "item002": 50,
    "item003": 0
}

@app.get("/inventory/{item_id}")
async def check_inventory(item_id: str):
    logger.info(f"Checking stock for item: {item_id}")
    stock = INVENTORY.get(item_id)
    if stock is None:
        raise HTTPException(status_code=404, detail="Item not found")
    return {"item_id": item_id, "stock": stock, "in_stock": stock > 0}

@app.post("/inventory/{item_id}/deduct")
async def deduct_inventory(item_id: str, amount: int = 1):
    logger.info(f"Attempting to deduct {amount} from {item_id}")
    stock = INVENTORY.get(item_id)
    if stock is None:
        raise HTTPException(status_code=404, detail="Item not found")
    if stock < amount:
        logger.error(f"Insufficient stock for {item_id}. Requested: {amount}, Available: {stock}")
        raise HTTPException(status_code=400, detail="Insufficient stock")
    
    INVENTORY[item_id] -= amount
    logger.info(f"Successfully deducted {amount} from {item_id}. New stock: {INVENTORY[item_id]}")
    return {"item_id": item_id, "deducted": amount, "remaining_stock": INVENTORY[item_id]}

@app.get("/health")
async def health_check():
    return {"status": "healthy"}
