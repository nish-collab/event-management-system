from flask import Flask, request, jsonify, abort
from flask_cors import CORS
import json
import os
from datetime import datetime

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, 'data')
EVENTS_FILE = os.path.join(DATA_DIR, 'events.json')
USERS_FILE = os.path.join(DATA_DIR, 'users.json')
REGS_FILE = os.path.join(DATA_DIR, 'registrations.json')

for path in (DATA_DIR,):
    os.makedirs(path, exist_ok=True)


def read_json(path, default):
    try:
        if not os.path.exists(path):
            return default
        with open(path, 'r', encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return default


def write_json(path, data):
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2, ensure_ascii=False)


app = Flask(__name__)
CORS(app)


@app.route('/api/events', methods=['GET'])
def get_events():
    events = read_json(EVENTS_FILE, [])
    return jsonify(events)


@app.route('/api/events', methods=['POST'])
def create_event():
    payload = request.get_json() or {}
    user = payload.get('user')
    if not user or user.get('role') != 'admin':
        return jsonify({'error': 'Only admins can create events'}), 403

    events = read_json(EVENTS_FILE, [])
    new_event = {
        'id': int(datetime.utcnow().timestamp() * 1000),
        'name': payload.get('name'),
        'type': payload.get('type'),
        'date': payload.get('date'),
        'time': payload.get('time'),
        'location': payload.get('location'),
        'description': payload.get('description'),
        'attendees': [],
        'createdBy': user.get('id'),
        'createdAt': datetime.utcnow().isoformat()
    }
    events.append(new_event)
    write_json(EVENTS_FILE, events)
    return jsonify(new_event), 201


@app.route('/api/login', methods=['POST'])
def login():
    payload = request.get_json() or {}
    name = payload.get('name')
    role = payload.get('role', 'student')
    if not name:
        return jsonify({'error': 'Name is required'}), 400

    users = read_json(USERS_FILE, [])
    # create simple user entry
    new_user = {
        'id': int(datetime.utcnow().timestamp() * 1000),
        'name': name,
        'role': role,
        'email': payload.get('email')
    }
    users.append(new_user)
    write_json(USERS_FILE, users)
    return jsonify(new_user)


@app.route('/api/events/<int:event_id>/register', methods=['POST'])
def register_event(event_id):
    payload = request.get_json() or {}
    # registration details should include student info
    registration = payload.get('registration')
    user = payload.get('user')
    if not registration or not user:
        return jsonify({'error': 'registration and user required'}), 400

    events = read_json(EVENTS_FILE, [])
    event = next((e for e in events if e['id'] == event_id), None)
    if not event:
        return jsonify({'error': 'Event not found'}), 404

    # persist registration
    regs = read_json(REGS_FILE, {})
    key = str(event_id)
    regs.setdefault(key, [])
    registration_entry = {
        'id': int(datetime.utcnow().timestamp() * 1000),
        'eventId': event_id,
        'user': user,
        'details': registration,
        'registeredAt': datetime.utcnow().isoformat()
    }
    regs[key].append(registration_entry)
    write_json(REGS_FILE, regs)

    # add attendee to event if user id present
    user_id = user.get('id')
    if user_id and user_id not in event.get('attendees', []):
        event.setdefault('attendees', []).append(user_id)
        write_json(EVENTS_FILE, events)

    return jsonify(registration_entry), 201


@app.route('/api/registrations', methods=['GET'])
def get_registrations():
    # optional ?role=admin (simple guard)
    role = request.args.get('role')
    if role != 'admin':
        return jsonify({'error': 'Only admin can view registrations'}), 403
    regs = read_json(REGS_FILE, {})
    return jsonify(regs)


if __name__ == '__main__':
    # default host 127.0.0.1 and port 5000
    app.run(debug=True)