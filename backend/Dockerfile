FROM node:26-alpine AS base
WORKDIR /app

FROM base AS deps
COPY backend/package*.json ./backend/
RUN cd /app/backend && npm ci

FROM deps AS dev
WORKDIR /app/backend
COPY backend/tsconfig*.json ./
COPY backend/vitest.config.ts ./
COPY shared/ /app/shared/
COPY backend/src/ ./src/
EXPOSE 8081
CMD ["npm", "run", "dev"]

FROM deps AS builder
COPY backend/tsconfig*.json ./backend/
COPY shared/ ./shared/
COPY backend/src/ ./backend/src/
RUN cd /app/backend && npm run build

FROM node:26-alpine AS runner
WORKDIR /app/backend
ENV NODE_ENV=production
COPY backend/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=builder /app/backend/dist ./dist
USER node
EXPOSE 8081
CMD ["node", "dist/backend/src/index.js"]
