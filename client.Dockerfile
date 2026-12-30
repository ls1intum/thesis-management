# Keep the default in step with .node-version, the version CI and local development use. The image
# build in CI passes the value from that file.
ARG NODE_VERSION=26.15.1
FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app
ENV CI=1
ENV HUSKY=0
# Node 25+ no longer bundles Corepack, so install a pinned copy.
RUN npm install --global corepack@0.37.0 && corepack enable

# Copy dependency files first for layer caching:
#   - scripts/ so the preinstall pnpm-only guard can find check-pnpm.js
COPY client/package.json client/pnpm-lock.yaml client/pnpm-workspace.yaml ./
COPY client/scripts/ ./scripts/
RUN pnpm install --frozen-lockfile

# Copy source and build
COPY client/ ./
RUN pnpm build

FROM nginx:1.31.11-alpine-slim

COPY --from=build /app/build /usr/share/nginx/html
COPY client/nginx/nginx.conf /etc/nginx/conf.d/default.conf
# The entrypoint of the nginx image runs the scripts in this folder before it starts nginx
COPY --chmod=755 client/nginx/generate-runtime-env.sh /docker-entrypoint.d/50-generate-runtime-env.sh

# The script writes runtime-env.js to this folder
WORKDIR /usr/share/nginx/html

EXPOSE 80
