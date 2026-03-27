# syntax=docker/dockerfile:1

# ─── Builder stage ────────────────────────────────────────────────────────────
FROM node:20 AS builder

WORKDIR /app

# Copy manifests first to maximise layer cache on dependency install
COPY package.json package-lock.json ./

# Install ALL dependencies (including devDependencies needed for build)
RUN npm ci

# Copy source and build configuration
COPY src/ ./src/
COPY tsconfig.json ./

# Compile TypeScript → dist/
RUN npm run build

# ─── Runtime stage ────────────────────────────────────────────────────────────
FROM node:20-alpine AS runtime

WORKDIR /app

# Copy compiled output from builder
COPY --from=builder /app/dist ./dist

# Copy manifests for production dependency install
COPY package.json package-lock.json ./

# Install production dependencies only
RUN npm ci --omit=dev

# Create non-root user (uid 1001 satisfies SC-003: uid ≥ 1000)
RUN addgroup -S appgroup && adduser -S -G appgroup -u 1001 appuser
USER appuser

# No EXPOSE: MCP communicates over stdio only

ENTRYPOINT ["node", "dist/index.js"]
