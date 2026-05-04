FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine
WORKDIR /app
COPY --from=build /app/package.json /app/package-lock.json* ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY --from=build /app/src/db/master/schema.sql ./dist/db/master/schema.sql
COPY --from=build /app/src/db/tenant/schema.sql ./dist/db/tenant/schema.sql
RUN adduser --disabled-password --no-create-home appuser
USER appuser
EXPOSE 3000
CMD ["node", "dist/server.js"]
