# Local development and preview only. Production is static files on Cloudflare.
# Debian rather than Alpine, because Wrangler's runtime needs glibc.
FROM node:22-bookworm-slim@sha256:c88745c2d38bc82ba20d2bdfdb18423b1d2b8968dbcfc6dbae140044ed14b31e AS deps
ENV ASTRO_TELEMETRY_DISABLED=1 WRANGLER_SEND_METRICS=false
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM deps AS dev
COPY --chown=node:node . .
EXPOSE 4321
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

FROM deps AS preview
COPY --chown=node:node . .
RUN npm run build
EXPOSE 8787
CMD ["npm", "run", "preview", "--", "--ip", "0.0.0.0"]
