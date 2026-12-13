FROM node:26.15.0-alpine AS build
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

FROM nginx:1.31.11-alpine

# Install runtime libraries required by the node binary
RUN apk add --no-cache libstdc++ libgcc

COPY --from=build /usr/local/bin/node /usr/local/bin/node

COPY --from=build /app/build /usr/share/nginx/html
COPY client/nginx/nginx.conf /etc/nginx/conf.d/default.conf

WORKDIR /usr/share/nginx/html

EXPOSE 80

CMD ["/bin/sh", "-c", "node generate-runtime-env.js && nginx -g \"daemon off;\""]
