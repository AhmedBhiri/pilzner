# A small web server for a model that is already built (python tools/build_model.py).
FROM nginx:stable-alpine-slim
COPY light/nginx.conf /etc/nginx/nginx.conf
COPY public /srv
RUN grep -qs '"models"' /srv/model/model.json || { echo "Models missing or outdated. Run: python tools/build_model.py"; exit 1; }
RUN chmod -R a+rX /srv && find /srv \( -name '*.js' -o -name '*.mjs' -o -name '*.css' -o -name '*.wasm' -o -name '*.json' -o -name '*.html' \) -exec gzip -9k {} +
USER 65532:65532
ENTRYPOINT ["nginx", "-g", "daemon off;"]
