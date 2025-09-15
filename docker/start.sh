#!/bin/bash

# Start script for News Scraper AI

set -e

echo "Starting News Scraper AI..."

# Wait for database to be ready
echo "Waiting for database..."
python -c "
import sqlite3
import time
import os

db_path = os.getenv('DATABASE_URL', 'sqlite:///news_scraper.db').replace('sqlite:///', '')
max_attempts = 30
attempt = 0

while attempt < max_attempts:
    try:
        conn = sqlite3.connect(db_path)
        conn.close()
        print('Database is ready!')
        break
    except Exception as e:
        attempt += 1
        print(f'Database not ready, attempt {attempt}/{max_attempts}: {e}')
        time.sleep(2)
else:
    print('Database connection failed after maximum attempts')
    exit(1)
"

# Initialize database
echo "Initializing database..."
cd /app/backend
python -c "
from database import init_db
from app import app
with app.app_context():
    init_db(app)
    print('Database initialized successfully')
"

# Start the application
echo "Starting Flask application..."
exec python app.py
