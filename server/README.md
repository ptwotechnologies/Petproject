# TeamHost Backend (MongoDB)

This is a tiny Express server to connect to MongoDB and expose REST endpoints for the static frontend.

## Setup

1. Copy `.env.example` to `.env` and set your Atlas URI and DB name:

   - `MONGODB_URI=` your connection string
   - `MONGODB_DB=teamhost`
   - `PORT=5050`

2. Install deps (in this folder):

   - `npm install`

3. Run:
   - `npm start`

## Endpoints

- `GET /api/health` → `{ ok: true }` if the DB is reachable.
- `GET /api/friends` → list of friends (from `friends` collection).
- `GET /api/chats/:friendId` → chat history for a friend.
- `POST /api/chats/:friendId/messages` → `{ text, from?, ts? }` to append a message.

## Notes

- The frontend currently uses localStorage via `assets/js/social.js`. You can switch it to call these endpoints once the backend is up.
- Collections will be created automatically on first insert.
