FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 4200
# --host 0.0.0.0 exposes the server outside the container
# --poll 2000 ensures hot-reloading works consistently across Docker volume mounts
CMD ["npm", "run", "start", "--", "--host", "0.0.0.0", "--poll", "2000"]