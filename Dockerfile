# CropCare Insight - single-image build for Cloud Run (and any container host).
#
# The image serves the built React client and the Express API from one process
# on PORT (default 8080). The shared workspace is bundled into the server build,
# so only server production dependencies are needed at runtime.

# --- dependencies -----------------------------------------------------------
FROM node:24-bookworm-slim AS deps
WORKDIR /app

ENV npm_config_update_notifier=false \
    npm_config_fund=false \
    npm_config_audit=false

# Copy only manifests first so Docker can cache the dependency layer.
COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY server/package.json ./server/
COPY client/package.json ./client/
COPY desktop/package.json ./desktop/
RUN npm ci

# --- build ------------------------------------------------------------------
FROM deps AS build
WORKDIR /app

COPY tsconfig.base.json ./
COPY shared ./shared
COPY server ./server
COPY client ./client

# `npm run build` typechecks the workspaces, builds the client with Vite and
# bundles the server (including @cropcare/shared) with esbuild.
RUN npm run build

# Deployment gate: the API and risk-engine test suites must pass.
RUN npm test

# --- runtime ----------------------------------------------------------------
FROM node:24-bookworm-slim AS runtime
WORKDIR /app

# Safe defaults for a zero-config demo container. Production deployments
# override these with Firestore + Cloud Storage (see cloudbuild.yaml).
ENV NODE_ENV=production \
    PORT=8080 \
    DATA_BACKEND=memory \
    STORAGE_BACKEND=local \
    LOCAL_UPLOAD_DIR=/tmp/cropcare-uploads \
    SEED_DEMO=true \
    LOG_LEVEL=info

COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY server/package.json ./server/
COPY client/package.json ./client/
COPY desktop/package.json ./desktop/
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/client/dist ./client/dist
COPY --from=build /app/server/dist ./server/dist

# Cloud Run runs as an arbitrary UID, but the Node image's `node` user works
# locally and on Cloud Run. Writable state lives in /tmp.
USER node

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server/dist/index.js"]
