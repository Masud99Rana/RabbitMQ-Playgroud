#!/bin/bash

SERVICE=$1

case $SERVICE in
  auth)
    docker compose up -d auth-db redis
    cd auth-service && npm run dev
    ;;
  user)
    docker compose up -d user-db redis
    cd user-service && npm run dev
    ;;
  chat)
    docker compose up -d chat-db redis
    cd chat-service && npm run dev
    ;;
  gateway)
    cd api-gateway && npm run dev
    ;;
  frontend)
    cd frontend && npm run dev
    ;;
  *)
    echo "Usage: ./dev.sh [auth|user|chat|gateway|frontend]"
    ;;
esac


# Then run:
# chmod +x dev.sh
# ./dev.sh auth
# This starts DB + Redis + service in hot reload mode.