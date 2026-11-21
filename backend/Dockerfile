FROM python:3.11-slim

WORKDIR /app

# Install psycopg2 and runtime OS packages cleanly
RUN apt-get update && apt-get install -y --no-install-recommends libpq5 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY ml ./ml
COPY app ./app
COPY assets ./assets
COPY console ./console

# Bake deterministic ML bundle & seed ledger defaults cleanly
RUN python ml/train_and_evaluate.py

ENV PORT=8080
EXPOSE 8080

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8080}"]
