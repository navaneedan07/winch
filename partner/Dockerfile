FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PORT=8080
WORKDIR /app
COPY requirements-gateway.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY carrier_gateway.py ./carrier_gateway.py
EXPOSE 8080
CMD ["python", "carrier_gateway.py"]
