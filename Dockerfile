FROM python:3.11-slim

WORKDIR /app

# Install dependencies
COPY microservices/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Copy shared library
COPY shared /app/shared

# Copy microservices code
COPY microservices /app/microservices

# Ensure /app is in PYTHONPATH so we can import shared
ENV PYTHONPATH=/app

# The command will be overridden by docker-compose for each service
CMD ["uvicorn", "microservices.order_service.main:app", "--host", "0.0.0.0", "--port", "8000"]
