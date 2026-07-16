import sqlite3
import os
from datetime import datetime, date, timedelta

DB_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'database')
DB_PATH = os.path.join(DB_DIR, 'calculator.db')

def get_db_connection():
    os.makedirs(DB_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def initialize_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            expression TEXT NOT NULL,
            result TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            is_favorite INTEGER DEFAULT 0,
            is_pinned INTEGER DEFAULT 0,
            operators_used TEXT
        )
    ''')
    conn.commit()
    conn.close()

def add_history(expression, result, operators_used=""):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO history (expression, result, created_at, is_favorite, is_pinned, operators_used)
        VALUES (?, ?, datetime('now', 'localtime'), 0, 0, ?)
    ''', (expression, result, operators_used))
    conn.commit()
    inserted_id = cursor.lastrowid
    conn.close()
    return inserted_id

def get_history(search_query=None, only_favorites=False):
    conn = get_db_connection()
    cursor = conn.cursor()
    query = "SELECT * FROM history WHERE 1=1"
    params = []
    
    if only_favorites:
        query += " AND is_favorite = 1"
    
    if search_query:
        query += " AND (expression LIKE ? OR result LIKE ?)"
        params.extend([f"%{search_query}%", f"%{search_query}%"])
        
    query += " ORDER BY is_pinned DESC, created_at DESC"
    
    cursor.execute(query, params)
    rows = cursor.fetchall()
    
    history_list = []
    for row in rows:
        history_list.append({
            'id': row['id'],
            'expression': row['expression'],
            'result': row['result'],
            'created_at': row['created_at'],
            'is_favorite': bool(row['is_favorite']),
            'is_pinned': bool(row['is_pinned']),
            'operators_used': row['operators_used']
        })
    conn.close()
    return history_list

def delete_history_item(item_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM history WHERE id = ?", (item_id,))
    conn.commit()
    changes = conn.total_changes
    conn.close()
    return changes > 0

def clear_all_history():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM history")
    conn.commit()
    conn.close()

def toggle_favorite(item_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE history SET is_favorite = 1 - is_favorite WHERE id = ?", (item_id,))
    conn.commit()
    cursor.execute("SELECT is_favorite FROM history WHERE id = ?", (item_id,))
    row = cursor.fetchone()
    conn.close()
    return bool(row['is_favorite']) if row else False

def toggle_pinned(item_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("UPDATE history SET is_pinned = 1 - is_pinned WHERE id = ?", (item_id,))
    conn.commit()
    cursor.execute("SELECT is_pinned FROM history WHERE id = ?", (item_id,))
    row = cursor.fetchone()
    conn.close()
    return bool(row['is_pinned']) if row else False

def get_statistics():
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # 1. Total calculations
    cursor.execute("SELECT COUNT(*) as total FROM history")
    total_count = cursor.fetchone()['total']
    
    # 2. Favorite calculations count
    cursor.execute("SELECT COUNT(*) as favorites FROM history WHERE is_favorite = 1")
    favorite_count = cursor.fetchone()['favorites']
    
    # 3. Pinned calculations count
    cursor.execute("SELECT COUNT(*) as pinned FROM history WHERE is_pinned = 1")
    pinned_count = cursor.fetchone()['pinned']
    
    # 4. Most used operator
    cursor.execute("SELECT operators_used FROM history WHERE operators_used IS NOT NULL AND operators_used != ''")
    rows = cursor.fetchall()
    operator_counts = {}
    for row in rows:
        ops = row['operators_used'].split(',')
        for op in ops:
            if op:
                operator_counts[op] = operator_counts.get(op, 0) + 1
    
    most_used_operator = "None"
    most_used_count = 0
    if operator_counts:
        most_used_operator = max(operator_counts, key=operator_counts.get)
        most_used_count = operator_counts[most_used_operator]
        
    # Translate operator keys to readable descriptions
    readable_operator_names = {
        '+': 'Addition',
        '-': 'Subtraction',
        '*': 'Multiplication',
        '/': 'Division',
        '%': 'Modulo',
        '**': 'Power',
        '^': 'Power',
        'sqrt': 'Square Root',
        'cbrt': 'Cube Root',
        'sin': 'Sine',
        'cos': 'Cosine',
        'tan': 'Tangent',
        'cot': 'Cotangent',
        'sec': 'Secant',
        'cosec': 'Cosecant',
        'asin': 'Arc Sine',
        'acos': 'Arc Cosine',
        'atan': 'Arc Tangent',
        'log': 'Logarithm (log10)',
        'ln': 'Natural Log (ln)',
        'fact': 'Factorial',
        'abs': 'Absolute Value'
    }
    display_operator = readable_operator_names.get(most_used_operator, most_used_operator)

    # 5. Daily calculation count (last 7 days, including today)
    cursor.execute('''
        SELECT date(created_at) as date, COUNT(*) as count 
        FROM history 
        WHERE created_at >= datetime('now', '-7 days')
        GROUP BY date(created_at)
        ORDER BY date(created_at) ASC
    ''')
    daily_rows = cursor.fetchall()
    daily_counts = {row['date']: row['count'] for row in daily_rows}
    
    today_val = date.today()
    daily_report = []
    for i in range(6, -1, -1):
        day = today_val - timedelta(days=i)
        day_str = day.strftime('%Y-%m-%d')
        daily_report.append({
            'label': day.strftime('%a'),
            'date': day_str,
            'count': daily_counts.get(day_str, 0)
        })

    # 6. Weekly calculation count (past 4 weeks)
    weekly_report = []
    for i in range(3, -1, -1):
        start_days = (i + 1) * 7
        end_days = i * 7
        if end_days == 0:
            cursor.execute("SELECT COUNT(*) as count FROM history WHERE created_at >= datetime('now', '-7 days')")
        else:
            cursor.execute("SELECT COUNT(*) as count FROM history WHERE created_at >= datetime('now', ?) AND created_at < datetime('now', ?)",
                           (f"-{start_days} days", f"-{end_days} days"))
        count = cursor.fetchone()['count']
        label = f"Wk -{i}" if i > 0 else "This Wk"
        weekly_report.append({
            'label': label,
            'count': count
        })
        
    # 7. Monthly calculation count (past 6 months)
    monthly_report = []
    for i in range(5, -1, -1):
        cursor.execute("SELECT strftime('%Y-%m', datetime('now', ?)) as month_str", (f"-{i} months",))
        month_str = cursor.fetchone()['month_str']
        
        cursor.execute("SELECT COUNT(*) as count FROM history WHERE strftime('%Y-%m', created_at) = ?", (month_str,))
        count = cursor.fetchone()['count']
        
        try:
            m_dt = datetime.strptime(month_str, '%Y-%m')
            label = m_dt.strftime('%b')
        except:
            label = month_str
            
        monthly_report.append({
            'label': label,
            'count': count
        })
        
    conn.close()
    
    return {
        'total_calculations': total_count,
        'favorite_calculations': favorite_count,
        'pinned_calculations': pinned_count,
        'most_used_operator': display_operator,
        'most_used_operator_count': most_used_count,
        'operator_distribution': operator_counts,
        'daily_report': daily_report,
        'weekly_report': weekly_report,
        'monthly_report': monthly_report
    }
