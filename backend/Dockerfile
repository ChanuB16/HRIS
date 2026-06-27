# Use Debian-based Node image for Python ML wheels compatibility
FROM node:18-bullseye

# Set working directory in container
WORKDIR /app

# Copy package.json and package-lock.json
COPY package*.json ./

# Install dependencies
RUN npm install

# Install Python runtime and pip for model inference
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 python3-pip \
  && rm -rf /var/lib/apt/lists/*

# Install Python ML dependencies used by Model/predict_from_json.py
RUN pip3 install --no-cache-dir \
  joblib \
  numpy \
  pandas \
  scikit-learn \
  imbalanced-learn \
  xgboost \
  openpyxl

# Copy the rest of the application code
COPY . .

# Expose port (must match PORT in .env)
EXPOSE 5000

# Set environment to production by default (can be overridden)
ENV NODE_ENV=production

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:5000/api/health', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})"

# Start the application
CMD ["npm", "start"]
