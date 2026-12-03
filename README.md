# Secure Connect & Communication Platform

A Node.js and Express backend for **Web Dev III (Lab 4)** that combines JWT authentication, role-based access control (RBAC), ownership-enforced notes CRUD, authenticated real-time chat via Socket.IO, and an event-driven architecture powered by Node.js `EventEmitter`.

---

## Key Features

- **Authentication & Hashing** — User signup/login with `bcrypt` salted password hashing and stateless `jsonwebtoken` (JWT) auth supporting both `Authorization: Bearer` headers and cookies.
- **Role-Based Access Control (RBAC)** — Route-level role guards separating standard `user` and `admin` permissions.
- **Ownership-Protected Notes** — Full CRUD (`/api/notes`) where users can only read, edit, or delete notes they own (`403 Forbidden` otherwise).
- **Real-Time Messaging** — Authenticated Socket.IO WebSocket connections with room-based chat (`join_room`, `send_message`, `receive_message`).
- **Event-Driven Side Effects** — Decoupled `EventEmitter` bus (`src/events/appEvents.js`) logging signups, logins, note lifecycle changes, and security alerts.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Runtime & Server | Node.js, Express.js |
| Database | MongoDB + Mongoose ODM |
| Auth & Security | `jsonwebtoken`, `bcrypt`, `dotenv` |
| Real-Time | Socket.IO (`v4.x`) |
| Event Bus | Node.js `events.EventEmitter` |
| Testing | `supertest`, `socket.io-client` |

---

## Quick Start

### 1. Prerequisites

- **Node.js** `>= 18.x`
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas URI

### 2. Install Dependencies

```bash
git clone https://github.com/da-tum/webdev_assign4
cd webdev_assign4
npm install
```

### 3. Configure Environment

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Default `.env` values:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/secureconnect
JWT_SECRET=supersecretjwtkey_change_in_production
JWT_EXPIRES_IN=24h
NODE_ENV=development
```

### 4. Start the Server

```bash
npm start
```

The server starts on `http://localhost:5000`.

### 5. Run the Test Suite

```bash
npm test
```

Runs `tests/run-tests.js` (38 assertions covering auth, bcrypt, RBAC, note ownership, Socket.IO rooms/messages, and event emissions).

---

## Project Layout

```text
├── server.js                     # HTTP & Socket.IO server entry point
├── screenshots/                  # Test & API output screenshots
├── package.json                  # Scripts and dependencies
├── .env.example                  # Sample environment variables
├── src/
│   ├── app.js                    # Express app, routes, /health, error handlers
│   ├── config/
│   │   └── db.js                 # MongoDB connection setup
│   ├── controllers/
│   │   ├── authController.js     # Signup & login handlers
│   │   └── noteController.js     # Notes CRUD handlers
│   ├── events/
│   │   └── appEvents.js          # EventEmitter bus & listeners
│   ├── middleware/
│   │   ├── auth.js               # JWT verification (Bearer / cookie)
│   │   ├── authorize.js          # Role-based access guard
│   │   ├── checkNoteOwnership.js # Note owner verification
│   │   ├── errorHandler.js       # 404 & centralized error middleware
│   │   └── validator.js          # Request payload validation
│   ├── models/
│   │   ├── User.js               # User schema & bcrypt pre-save hook
│   │   └── Note.js               # Note schema with owner reference
│   ├── routes/
│   │   ├── authRoutes.js         # /api/auth/*
│   │   ├── noteRoutes.js         # /api/notes/*
│   │   └── userRoutes.js         # /api/user/* & /api/admin/*
│   ├── sockets/
│   │   └── chatSocket.js         # Socket.IO auth & room messaging
│   └── utils/
│       └── token.js              # JWT sign & verify helpers
└── tests/
    └── run-tests.js              # Automated integration & socket tests
```

---

## API Reference

### Endpoints Overview

| Group | Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- | :--- |
| **Health** | `GET` | `/health` | Public | Service health check |
| **Auth** | `POST` | `/api/auth/signup` | Public | Register a new user |
| **Auth** | `POST` | `/api/auth/login` | Public | Authenticate & receive JWT |
| **User** | `GET` | `/api/user/profile` | `user`, `admin` | Get authenticated user profile |
| **Admin** | `GET` | `/api/admin/dashboard` | `admin` only | Admin-only dashboard |
| **Notes** | `POST` | `/api/notes` | Authenticated | Create a new note |
| **Notes** | `GET` | `/api/notes` | Authenticated | List current user's notes |
| **Notes** | `GET` | `/api/notes/:id` | Owner only | Get a specific note |
| **Notes** | `PUT` | `/api/notes/:id` | Owner only | Update a specific note |
| **Notes** | `DELETE` | `/api/notes/:id` | Owner only | Delete a specific note |

> Protected endpoints expect `Authorization: Bearer <token>` or a `token=<token>` cookie.

### Sample Payloads

<details>
<summary><strong>Auth: Signup & Login</strong></summary>

**`POST /api/auth/signup`**

```json
{
  "username": "victor",
  "email": "victor@example.com",
  "password": "password123",
  "role": "user"
}
```

Response (`201 Created`):

```json
{
  "message": "User registered",
  "id": "6afdd68eabca97afb749ab13",
  "username": "victor",
  "email": "victor@example.com"
}
```

**`POST /api/auth/login`**

```json
{
  "email": "victor@example.com",
  "password": "password123"
}
```

Response (`200 OK`):

```json
{
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

</details>

<details>
<summary><strong>Notes: Create & Read</strong></summary>

**`POST /api/notes`**

```json
{
  "title": "My First Note",
  "content": "This is my first note of web dev -III"
}
```

Response (`201 Created`):

```json
{
  "_id": "6afdd68fabca97afb749ab16",
  "id": "6afdd68fabca97afb749ab16",
  "title": "My First Note",
  "content": "This is my first note of web dev -III",
  "owner": "6afdd68eabca97afb749ab13",
  "createdAt": "2026-11-18T16:47:11.079Z",
  "updatedAt": "2026-11-18T16:47:11.079Z"
}
```

</details>

---

## Real-Time Chat (Socket.IO)

- **Endpoint**: `ws://localhost:5000`
- **Handshake Auth**: Pass JWT via `auth: { token: "<jwt>" }`

| Event | Direction | Payload | Purpose |
| :--- | :--- | :--- | :--- |
| `join_room` | Client -> Server | `roomName` (e.g. `"general"`) | Subscribe socket to a chat room |
| `send_message` | Client -> Server | `{ room, sender, message }` | Broadcast a message to the room |
| `receive_message` | Server -> Clients | `{ room, sender, message, timestamp }` | Deliver message to room members |

---

## Event-Driven Architecture (`EventEmitter`)

`src/events/appEvents.js` decouples logging and side effects from request handlers:

| Event | Triggered When |
| :--- | :--- |
| `user:signup` | A new user registers |
| `user:login` | A user logs in successfully |
| `note:created` | A note is created |
| `note:deleted` | A note is deleted |
| `security:alert` | Failed login or suspicious activity occurs |

---

## Security Highlights

1. **Zero Plaintext Passwords** — `User` schema hashes passwords via `bcrypt` pre-save hooks and excludes `password` from queries.
2. **Stateless JWT Verification** — `HS256` signed tokens with configurable expiration (`JWT_EXPIRES_IN`).
3. **Layered Authorization** — Combines JWT authentication (`auth.js`), role checks (`authorize.js`), and resource ownership (`checkNoteOwnership.js`).
4. **Input Validation** — Enforces email format, required fields, and password length constraints via `validator.js`.

---

## Screenshots

### Automated Test Suite (`npm test`)

![Automated Test Suite](screenshots/01-test-suite.png)

### Authentication & Protected Notes API

![Authentication and Notes API](screenshots/02-auth-and-notes-api.png)

### Server Logs — Socket.IO, EventEmitter & RBAC

![Socket.IO, EventEmitter and RBAC Logs](screenshots/03-rbac-socketio-events.png)
