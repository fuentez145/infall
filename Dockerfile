# Build the page into plain files
FROM node:22-bookworm AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG SITE_URL
ENV STATIC_SITE=1 NEXT_TELEMETRY_DISABLED=1 SITE_URL=$SITE_URL
RUN npm run build

# Serve them
FROM nginx:alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/out /usr/share/nginx/html
