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
#   - vendor/ holds the unpublished AET UI library until the migration is finished
COPY client/package.json client/pnpm-lock.yaml client/pnpm-workspace.yaml ./
COPY client/scripts/ ./scripts/
COPY client/vendor/ ./vendor/
RUN pnpm install --frozen-lockfile

# Copy source and build
COPY client/ ./
RUN pnpm build

FROM nginx:1.31.11-alpine

# Install runtime libraries required by the node binary (Node.js 26 also links against libatomic)
RUN apk add --no-cache libstdc++ libgcc libatomic

COPY --from=build /usr/local/bin/node /usr/local/bin/node

COPY --from=build /app/build /usr/share/nginx/html
COPY client/nginx/nginx.conf /etc/nginx/conf.d/default.conf

WORKDIR /usr/share/nginx/html

EXPOSE 80

CMD ["/bin/sh", "-c", "node generate-runtime-env.js && nginx -g \"daemon off;\""]
