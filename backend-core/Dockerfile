# backend-core runs on Bun, so use the official Bun image (Render has no native
# Bun runtime — deploy this service as a Docker web service).
FROM oven/bun:1

WORKDIR /app

# Install deps first for better layer caching
COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile || bun install

# App source
COPY . .

ENV NODE_ENV=production

# Render injects $PORT and expects the app to listen on it.
# backend-core reads process.env.PORT (falls back to 4000).
EXPOSE 4000

CMD ["bun", "run", "src/index.ts"]
