from flask import Flask, request, jsonify, g
from flask_cors import CORS
import sqlite3
import uuid
import os
from datetime import datetime

DB_PATH = os.path.join(os.path.dirname(__file__), 'events.db')

app = Flask(__name__)
CORS(app)

# --- Database helpers ---

def get_db():
    db = getattr(g, '_database', None)
    if db is None:
        db = g._database = sqlite3.connect(DB_PATH)
        db.row_factory = sqlite3.Row
    return db

@app.teardown_appcontext
def close_connection(exception):
    db = getattr(g, '_database', None)
    if db is not None:
        db.close()


def init_db():
    db = sqlite3.connect(DB_PATH)
    cur = db.cursor()
    # users: token is a simple auth token (not secure, for prototype)
    cur.execute('''
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        role TEXT NOT NULL DEFAULT 'student',
        token TEXT
    )
    ''')

    cur.execute('''
    CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        type TEXT,
        date TEXT,
        time TEXT,
        location TEXT,
        description TEXT,
        created_at TEXT
    )
    ''')

    cur.execute('''
    CREATE TABLE IF NOT EXISTS registrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_id INTEGER,
        user_id INTEGER,
        created_at TEXT,
        UNIQUE(event_id, user_id)
    )
    ''')

    cur.execute('''
    CREATE TABLE IF NOT EXISTS feedback (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_id INTEGER,
        user_id INTEGER,
        text TEXT,
        created_at TEXT
    )
    ''')

    db.commit()
    db.close()

# initialize DB on startup
init_db()

# --- Utility ---

def row_to_dict(row):
    if not row:
        return None
    return {k: row[k] for k in row.keys()}


def require_auth(func):
    def wrapper(*args, **kwargs):
        auth = request.headers.get('Authorization', '')
        if auth.lower().startswith('bearer '):
            token = auth[7:]
        else:
            return jsonify({'error': 'Authorization header required (Bearer token)'}), 401
        db = get_db()
        cur = db.cursor()
        cur.execute('SELECT * FROM users WHERE token = ?', (token,))
        user = cur.fetchone()
        if not user:
            return jsonify({'error': 'Invalid token'}), 401
        g.user = row_to_dict(user)
        return func(*args, **kwargs)
    wrapper.__name__ = func.__name__
    return wrapper

# --- Auth endpoints ---

@app.route('/api/register', methods=['POST'])
def register():
    data = request.get_json() or {}
    name = data.get('name')
    email = data.get('email')
    role = data.get('role', 'student')
    if not name or not email:
        return jsonify({'error':'name and email required'}), 400
    db = get_db()
    cur = db.cursor()
    # check existing
    cur.execute('SELECT * FROM users WHERE email = ?', (email,))
    existing = cur.fetchone()
    token = str(uuid.uuid4())
    if existing:
        # update token
        cur.execute('UPDATE users SET token = ? WHERE email = ?', (token, email))
        db.commit()
        cur.execute('SELECT * FROM users WHERE email = ?', (email,))
        user = cur.fetchone()
    else:
        cur.execute('INSERT INTO users (name,email,role,token) VALUES (?,?,?,?)', (name,email,role,token))
        db.commit()
        cur.execute('SELECT * FROM users WHERE email = ?', (email,))
        user = cur.fetchone()
    return jsonify({'token': token, 'user': row_to_dict(user)})

@app.route('/api/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    email = data.get('email')
    if not email:
        return jsonify({'error':'email required'}), 400
    db = get_db()
    cur = db.cursor()
    cur.execute('SELECT * FROM users WHERE email = ?', (email,))
    user = cur.fetchone()
    if not user:
        return jsonify({'error':'user not found'}), 404
    token = str(uuid.uuid4())
    cur.execute('UPDATE users SET token = ? WHERE email = ?', (token, email))
    db.commit()
    return jsonify({'token': token, 'user': row_to_dict(user)})

@app.route('/api/me', methods=['GET'])
@require_auth
def me():
    return jsonify({'user': g.user})

# --- Events endpoints ---

@app.route('/api/events', methods=['GET','POST'])
def events_list_create():
    db = get_db()
    cur = db.cursor()
    if request.method == 'GET':
        cur.execute('SELECT * FROM events ORDER BY date ASC')
        rows = cur.fetchall()
        events = []
        for r in rows:
            evt = row_to_dict(r)
            # count attendees
            cur.execute('SELECT COUNT(*) as c FROM registrations WHERE event_id = ?', (evt['id'],))
            evt['attendee_count'] = cur.fetchone()['c']
            events.append(evt)
        return jsonify({'events': events})

    # POST -> create event (require auth)
    data = request.get_json() or {}
    name = data.get('name')
    if not name:
        return jsonify({'error':'name required'}), 400
    type_ = data.get('type')
    date = data.get('date')
    time = data.get('time')
    location = data.get('location')
    description = data.get('description')
    created_at = datetime.utcnow().isoformat()
    cur.execute('INSERT INTO events (name,type,date,time,location,description,created_at) VALUES (?,?,?,?,?,?,?)',
                (name,type_,date,time,location,description,created_at))
    db.commit()
    eid = cur.lastrowid
    cur.execute('SELECT * FROM events WHERE id = ?', (eid,))
    return jsonify({'event': row_to_dict(cur.fetchone())}), 201

@app.route('/api/events/<int:event_id>', methods=['GET','PUT','DELETE'])
def event_detail(event_id):
    db = get_db()
    cur = db.cursor()
    cur.execute('SELECT * FROM events WHERE id = ?', (event_id,))
    row = cur.fetchone()
    if not row:
        return jsonify({'error':'not found'}), 404
    if request.method == 'GET':
        evt = row_to_dict(row)
        cur.execute('SELECT u.id,u.name FROM registrations r JOIN users u ON r.user_id=u.id WHERE r.event_id=?', (event_id,))
        evt['attendees'] = [row_to_dict(r) for r in cur.fetchall()]
        return jsonify({'event': evt})
    if request.method == 'PUT':
        data = request.get_json() or {}
        cur.execute('UPDATE events SET name=?,type=?,date=?,time=?,location=?,description=? WHERE id=?',
                    (data.get('name'),data.get('type'),data.get('date'),data.get('time'),data.get('location'),data.get('description'),event_id))
        db.commit()
        cur.execute('SELECT * FROM events WHERE id = ?', (event_id,))
        return jsonify({'event': row_to_dict(cur.fetchone())})
    if request.method == 'DELETE':
        cur.execute('DELETE FROM events WHERE id = ?', (event_id,))
        db.commit()
        return jsonify({'deleted': True})

@app.route('/api/events/<int:event_id>/register', methods=['POST'])
@require_auth
def register_event(event_id):
    db = get_db()
    cur = db.cursor()
    user = g.user
    # toggle registration
    cur.execute('SELECT * FROM registrations WHERE event_id=? AND user_id=?', (event_id, user['id']))
    exists = cur.fetchone()
    if exists:
        cur.execute('DELETE FROM registrations WHERE id = ?', (exists['id'],))
        db.commit()
        action = 'cancelled'
    else:
        cur.execute('INSERT OR IGNORE INTO registrations (event_id,user_id,created_at) VALUES (?,?,?)', (event_id,user['id'],datetime.utcnow().isoformat()))
        db.commit()
        action = 'registered'
    # return count
    cur.execute('SELECT COUNT(*) as c FROM registrations WHERE event_id = ?', (event_id,))
    count = cur.fetchone()['c']
    return jsonify({'action': action, 'attendee_count': count})

# --- Feedback ---
@app.route('/api/feedback', methods=['POST'])
@require_auth
def post_feedback():
    data = request.get_json() or {}
    event_id = data.get('event_id')
    text = data.get('text')
    if not event_id or not text:
        return jsonify({'error':'event_id and text required'}), 400
    db = get_db()
    cur = db.cursor()
    cur.execute('INSERT INTO feedback (event_id,user_id,text,created_at) VALUES (?,?,?,?)', (event_id, g.user['id'], text, datetime.utcnow().isoformat()))
    db.commit()
    return jsonify({'ok': True})

@app.route('/api/feedback/<int:event_id>', methods=['GET'])
@require_auth
def get_feedback(event_id):
    # only admin can view all feedbacks
    if g.user['role'] != 'admin':
        return jsonify({'error':'admin required'}), 403
    db = get_db()
    cur = db.cursor()
    cur.execute('SELECT f.id, f.text, f.created_at, u.id as user_id, u.name as user_name FROM feedback f JOIN users u ON f.user_id=u.id WHERE f.event_id=?', (event_id,))
    rows = cur.fetchall()
    res = [row_to_dict(r) for r in rows]
    return jsonify({'feedback': res})

# --- Admin users listing ---
@app.route('/api/users', methods=['GET'])
@require_auth
def users_list():
    if g.user['role'] != 'admin':
        return jsonify({'error':'admin required'}), 403
    db = get_db()
    cur = db.cursor()
    cur.execute('SELECT id,name,email,role FROM users')
    users = [row_to_dict(r) for r in cur.fetchall()]
    return jsonify({'users': users})

# Run
if __name__ == '__main__':
    print('Starting backend on http://127.0.0.1:8000')
    app.run(host='0.0.0.0', port=8000, debug=True)
