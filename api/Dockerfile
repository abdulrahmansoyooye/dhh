# syntax=docker/dockerfile:1

# ---- Stage 1: install everything and compile the TypeScript ----
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# Remove development-only packages so the final image stays small
RUN npm prune --omit=dev

# ---- Stage 2: the image that actually runs ----
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist

# Do not run as root inside the container
USER node

EXPOSE 3000
CMD ["node", "dist/main.js"]