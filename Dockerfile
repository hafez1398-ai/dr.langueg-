# LINGUA AI — production image (Next.js 15 + SQLite)
# Build:  docker build -t lingua-ai .
# Run:    docker run -p 3000:3000 -v lingua-data:/app/.data -e AUTH_SECRET=... lingua-ai

FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# ---- dependencies + build ----
FROM base AS build
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- runtime ----
FROM base AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/next.config.ts ./next.config.ts
COPY --from=build /app/public ./public
COPY --from=build /app/tsconfig.json ./tsconfig.json
# Needed by the db:seed / content:check scripts (tsx loads these at runtime).
COPY --from=build /app/src ./src
COPY --from=build /app/scripts ./scripts
# Persistent SQLite data lives in /app/.data (mount a volume here).
VOLUME ["/app/.data"]
EXPOSE 3000
# First run on an empty volume: `docker compose run --rm lingua-ai npm run db:seed`
CMD ["npm", "run", "start"]
