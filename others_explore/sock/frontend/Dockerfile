# Stage 1: Build (optional if using Tailwind CLI locally)
FROM node:18-alpine AS build
WORKDIR /app

# If using Tailwind CLI, install dependencies
# RUN npm install -g tailwindcss
# COPY . .
# RUN tailwindcss -i ./index.html -o ./dist/tailwind.css --minify

# Stage 2: Serve with Nginx
FROM nginx:alpine
COPY index.html /usr/share/nginx/html/index.html
COPY app.js /usr/share/nginx/html/app.js

# If you have a local tailwind.css file
# COPY tailwind.css /usr/share/nginx/html/tailwind.css

# Expose port
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
