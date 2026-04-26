FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

COPY . .
ARG VITE_API_BASE_URL
ARG FRONTEND_PUBLIC_URL
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV FRONTEND_PUBLIC_URL=${FRONTEND_PUBLIC_URL}
RUN npm run build

EXPOSE 4173

CMD ["npm", "run", "preview", "--", "--host", "0.0.0.0", "--port", "4173"]
