# Copilot instructions — Chat microservices repo

This repository is a small TypeScript Node.js microservices stack (API Gateway, Auth, User, Chat, Frontend) wired together via `docker-compose.yml`. Use these notes to be immediately productive when editing or extending the codebase.

## Big picture
- Services: `api-gateway`, `auth-service`, `user-service`, `chat-service`, and `frontend` are separate containers (see `docker-compose.yml`).
- The API Gateway (`api-gateway/src/routes/gatewayRoutes.ts`) proxies incoming requests by path prefixes to env-configured backend URLs: `AUTH_SERVICE`, `USER_SERVICE`, `CHAT_SERVICE`.
- Each backend is a small Express + TypeScript app with a `src/index.ts` entrypoint and route modules under `src/routes/`.
- Persistence: each service uses its own Postgres container (configured in `docker-compose.yml`) and a local Prisma client under `*/prisma/`. Redis (single container) is used for real-time concerns (chat socket adapter and caching).

## Key integration points (what to check when changing behavior)
- API Gateway proxy: `api-gateway/src/routes/gatewayRoutes.ts` — it forwards headers, body, method, and query params via `axios`. Keep paths and header expectations in sync.
- Auth middleware: each service expects JWTs. See `auth-service/src/middleware/authMiddleware.ts` for token parsing and `auth-service/src/controllers/authController.ts` for token issuance (uses `process.env.JWT_SECRET`).
- Prisma clients: each service exposes a client at `*/prisma/client.ts` and a schema in `*/prisma/schema.prisma` — migrations are not included here, but schema and client usage follow the same pattern across services.
- Socket layer: `chat-service/src/socket/index.ts` initializes Socket.IO with a Redis adapter (`socket.io-redis`). The socket handshake expects `userId` in `socket.handshake.query`. Events in use: `send_message`, `receive_message`, `join_room`, `leave_room`.

## Developer workflows (discoverable / reliable commands)
- Start full stack (builds images and runs containers):
```powershell
docker-compose up --build
```
- Follow logs for a service (PowerShell):
```powershell
docker-compose logs -f api-gateway
docker-compose logs -f chat-service
```
- Environment variables used in compose (important ones to set when running locally):
  - `PORT` for each service
  - `DATABASE_URL` in each service (Postgres connection string)
  - `JWT_SECRET` used by auth and validated by middleware
  - `REDIS_HOST` / `REDIS_PORT` for Redis access

Note: each service uses `dotenv` and reads env vars in `src/index.ts`.

## Project-specific conventions & patterns
- Directory layout per service: `src/index.ts` (entry), `src/routes/*` (express routes), `src/controllers/*` (business logic), `src/middleware/*` (auth, etc.), `prisma/` (schema and client). Follow this layout for new services.
- Routing pattern: services mount their routes under a service-specific prefix (`/auth`, `/users`, `/chats`) and the gateway re-exposes them under the same prefixes. When adding routes, ensure prefix consistency.
- Error handling: controllers return JSON with `{ message: ... }` and use status codes; the gateway propagates downstream status codes when possible.
- JWT flow: `auth-service` issues tokens with `jwt.sign({ id, email }, JWT_SECRET, { expiresIn: '7d' })`. Middleware expects `Authorization: Bearer <token>` header format.

## Where to look when debugging or changing behavior
- Gateway proxy behavior: `api-gateway/src/routes/gatewayRoutes.ts` (important when requests are not reaching services or headers are lost).
- Authentication issues: `auth-service/src/controllers/authController.ts` and `auth-service/src/middleware/authMiddleware.ts`.
- Realtime/scaling issues: `chat-service/src/socket/index.ts` (Redis adapter, online user map, room joins).
- DB interactions: `*/prisma/client.ts` and `*/prisma/schema.prisma` in each service.

## Examples (quick references)
- Proxy example: add a new user-route in `user-service/src/routes/userRoutes.ts`, then it will be reachable via `http://localhost:3000/users/...` through the gateway because `api-gateway` forwards `/users/*` to the `USER_SERVICE` URL.
- Socket example: to broadcast a message to a chat room, `chat-service` emits to a room id via `io.to(chatId).emit('receive_message', data)` (see `chat-service/src/socket/index.ts`). Ensure clients join rooms with `join_room`.

## Do not assume / gotchas
- The gateway forwards raw headers — but if you change authentication header names or add custom headers, verify the gateway and services agree.
- Socket handshake uses `handshake.query.userId` (string). If you change auth to pass tokens in headers for sockets, update `chat-service/src/socket/index.ts` accordingly.

If anything here is unclear or you want examples expanded (e.g., how to run a single service locally without Docker, or where Prisma migrations should live), tell me which section to expand and I will iterate.
