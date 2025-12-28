#!/bin/bash
# deploy.sh

set -e

echo "Starting deployment..."

# Environment
ENV=${1:-production}
SERVICE=${2:-order-service}

# Build Docker image
echo "Building Docker image for $SERVICE..."
docker build -t $SERVICE:$ENV-latest .

# Push to registry (if using)
# docker push $REGISTRY/$SERVICE:$ENV-latest

# Update deployment
echo "Updating $SERVICE deployment..."
kubectl set image deployment/$SERVICE $SERVICE=$SERVICE:$ENV-latest -n $ENV

# Wait for rollout
echo "Waiting for rollout to complete..."
kubectl rollout status deployment/$SERVICE -n $ENV --timeout=300s

# Run smoke tests
echo "Running smoke tests..."
curl -f http://$SERVICE.$ENV.svc.cluster.local:3000/health

echo "Deployment completed successfully!"
