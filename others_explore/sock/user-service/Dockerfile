FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install


# Copy everything including prisma/schema.prisma
COPY . .
# Now prisma files exist → generate works
RUN npx prisma generate

RUN npm run build
EXPOSE 3003
CMD ["npm", "start"]
