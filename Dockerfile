FROM python:3.11-slim

RUN apt-get update && \
    apt-get install -y --no-install-recommends nmap && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY scanner.py config.py supabase_sync.py agent.py ./

ENTRYPOINT ["python", "agent.py"]
CMD ["scan"]
