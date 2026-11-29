# Stage 1: Build the React/Vite static bundle
FROM node:20-alpine AS builder

WORKDIR /app

# Copy lockfiles first so Docker caches npm ci unless dependencies change
COPY package*.json ./
RUN npm ci

# Copy source code and bake API endpoint into production bundle
COPY . .
ARG VITE_API_URL=http://localhost:5000
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# Stage 2: Serve static files via lightweight Nginx
FROM nginx:alpine

# Remove default Nginx site config and add SPA-aware config
RUN rm /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy only the compiled static assets from Stage 1
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]