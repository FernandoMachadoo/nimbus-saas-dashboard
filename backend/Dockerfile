FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Usuário sem privilégios; /app precisa ser gravável para o SQLite padrão
RUN useradd --system --uid 10001 --no-create-home nimbus && chown nimbus /app

COPY app ./app

USER nimbus

EXPOSE 8000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
