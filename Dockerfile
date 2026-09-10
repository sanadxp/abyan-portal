FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
COPY --from=build /app/src/data ./src/data
ENV PORT=3001
ENV NODE_ENV=production
ENV SESSION_TTL_DAYS=7
ENV IDLE_TIMEOUT_MIN=30
EXPOSE 3001
CMD ["node", "server/index.mjs"]
