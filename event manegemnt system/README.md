Backend for University Event Management System (prototype)

This is a lightweight Flask-based backend that provides REST endpoints for the frontend static app.

Features
- User register/login (token-based; tokens stored in DB)
- Event CRUD (create, list, update, delete)
- Event registration (toggle) per-user
- Feedback submission and admin feedback listing
- Admin user listing

Storage
- Uses SQLite database at `events.db` (created automatically)

How to run (Windows PowerShell)
1. Create and activate a virtual environment (recommended):

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

2. Install dependencies:

```powershell
pip install -r requirements.txt
```

3. Run the backend:

```powershell
python event.py
```

The API will be available at http://127.0.0.1:8000

API notes
- Register: POST /api/register { name, email, role }
  - Returns token and user. Use "role": "admin" to create an admin user.
- Login: POST /api/login { email }
  - Returns token.
- Pass token in Authorization header: Authorization: Bearer <token>
- Events: GET /api/events, POST /api/events (create)
- Event detail: GET /api/events/<id>
- Register for event: POST /api/events/<id>/register (auth required)
- Feedback: POST /api/feedback { event_id, text } (auth required)
- Admin-only: GET /api/users, GET /api/feedback/<event_id>

Security
- This is a prototype. Tokens are simple UUIDs stored in the DB. Do not use in production without proper auth, HTTPS, password handling, and input validation.

Next steps you may want me to implement
- Integrate frontend fetch calls to hit these endpoints
- Add password-based auth and JWT
- Add migrations and better data modeling (SQLAlchemy/SQLModel)
- Add unit tests and CI
