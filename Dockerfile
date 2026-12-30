FROM python:3.12-slim

WORKDIR /app

# OpenCV system runtime libs
RUN apt-get update && apt-get install -y --no-install-recommends \
    libglib2.0-0 libgl1 libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY ml/ ml/
COPY backend/ backend/

# Train calibrated models inside image if artifacts are absent
RUN if [ ! -f ml/artifacts/rsl_bundle.pkl ]; then \
      python -m ml.data_gen && python -m ml.train_rsl && python -m ml.train_forecast; \
    fi

EXPOSE 8000
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
