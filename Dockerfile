# DO NOT DRAW — Cloud Run image (Express serves the built Vite client + Gemini API)
FROM node:20-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY --from=build /app/dist-server ./dist-server
# Cloud Run sets PORT (8080); GEMINI_API_KEY is passed in at deploy time, never baked in.
CMD ["node", "dist-server/server/index.js"]
