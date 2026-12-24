# Step 1 downloads and converts the recognition model. Step 2 is a plain web server.
FROM python:3.13-slim AS model
WORKDIR /app
COPY tools/requirements.txt tools/
RUN pip install --no-cache-dir -r tools/requirements.txt --extra-index-url https://download.pytorch.org/whl/cpu
COPY tools tools
RUN python tools/build_model.py

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY public /srv
COPY --from=model /app/public/model /srv/model
