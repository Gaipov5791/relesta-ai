FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY broadcast ./broadcast
COPY templates ./templates
COPY phrases ./phrases

ENV PYTHONUNBUFFERED=1

CMD ["python", "-m", "broadcast", "webhook"]
