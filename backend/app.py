from flask import Flask, request, jsonify, g
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired
from functools import wraps
import mysql.connector
import os

app = Flask(__name__)
CORS(app)

SECRET_KEY = os.environ.get('SECRET_KEY', 'watch-zone-dev-secret-key-change-in-prod')
TOKEN_MAX_AGE = 60 * 60 * 24 * 7  # 7 days
serializer = URLSafeTimedSerializer(SECRET_KEY)

DB_CONFIG = {
    'host': os.environ.get('DB_HOST', 'localhost'),
    'user': os.environ.get('DB_USER', 'root'),
    'password': os.environ.get('DB_PASSWORD', ''),
    'database': os.environ.get('DB_NAME', 'watch_catalog'),
}


def get_db():
    return mysql.connector.connect(**DB_CONFIG)


def _column_exists(cursor, table_name, col_name):
    cursor.execute(
        """
        SELECT COUNT(*) FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = %s AND TABLE_NAME = %s AND COLUMN_NAME = %s
        """,
        (DB_CONFIG['database'], table_name, col_name),
    )
    return cursor.fetchone()[0] > 0


def init_db():
    """Initialize database tables, safely migrate existing products table, and seed defaults."""
    base_cfg = {k: v for k, v in DB_CONFIG.items() if k != 'database'}
    root_conn = mysql.connector.connect(**base_cfg)
    root_cur = root_conn.cursor()
    root_cur.execute(
        f"CREATE DATABASE IF NOT EXISTS `{DB_CONFIG['database']}` "
        "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
    )
    root_conn.commit()
    root_cur.close()
    root_conn.close()

    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(120) NOT NULL,
            email VARCHAR(190) NOT NULL UNIQUE,
            password_hash VARCHAR(255) NOT NULL,
            role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
            avatar_color VARCHAR(20) NOT NULL DEFAULT '#8b6914',
            bio TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS products (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            brand VARCHAR(100) NOT NULL DEFAULT 'Independent',
            category VARCHAR(60) NOT NULL DEFAULT 'Luxury',
            movement VARCHAR(60) NOT NULL DEFAULT 'Automatic',
            case_size VARCHAR(30) NOT NULL DEFAULT '40mm',
            description TEXT NOT NULL,
            price DECIMAL(10,2) NOT NULL,
            stock INT NOT NULL DEFAULT 5,
            image LONGTEXT,
            created_by INT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    """)

    # Safe migrations for pre-existing `products` tables
    migrations = [
        ('brand', "ALTER TABLE products ADD COLUMN brand VARCHAR(100) NOT NULL DEFAULT 'Independent'"),
        ('category', "ALTER TABLE products ADD COLUMN category VARCHAR(60) NOT NULL DEFAULT 'Luxury'"),
        ('movement', "ALTER TABLE products ADD COLUMN movement VARCHAR(60) NOT NULL DEFAULT 'Automatic'"),
        ('case_size', "ALTER TABLE products ADD COLUMN case_size VARCHAR(30) NOT NULL DEFAULT '40mm'"),
        ('stock', "ALTER TABLE products ADD COLUMN stock INT NOT NULL DEFAULT 5"),
        ('created_by', "ALTER TABLE products ADD COLUMN created_by INT NULL"),
    ]
    for col, ddl in migrations:
        if not _column_exists(cursor, 'products', col):
            cursor.execute(ddl)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS favorites (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            product_id INT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY uq_user_product (user_id, product_id),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS reviews (
            id INT AUTO_INCREMENT PRIMARY KEY,
            product_id INT NOT NULL,
            user_id INT NOT NULL,
            rating TINYINT NOT NULL,
            comment TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS price_history (
            id INT AUTO_INCREMENT PRIMARY KEY,
            product_id INT NOT NULL,
            price DECIMAL(10,2) NOT NULL,
            recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS activity_logs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NULL,
            action VARCHAR(80) NOT NULL,
            entity_type VARCHAR(50),
            entity_id INT NULL,
            details VARCHAR(255),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS notifications (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NULL,
            title VARCHAR(140) NOT NULL,
            message VARCHAR(255) NOT NULL,
            is_read BOOLEAN NOT NULL DEFAULT FALSE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    """)

    # Seed default admin if no users exist
    cursor.execute("SELECT COUNT(*) FROM users")
    if cursor.fetchone()[0] == 0:
        cursor.execute(
            """
            INSERT INTO users (name, email, password_hash, role, avatar_color, bio)
            VALUES (%s, %s, %s, 'admin', '#8b6914', %s)
            """,
            (
                'Watch Zone Curator',
                'admin@watchzone.io',
                generate_password_hash('Admin123!'),
                'Head of Horology & Catalog Operations at Watch Zone.',
            ),
        )

    # Seed initial watches if catalog is empty
    cursor.execute("SELECT COUNT(*) FROM products")
    if cursor.fetchone()[0] == 0:
        sample_watches = [
            ('Rolex Submariner Date', 'Rolex', 'Diver', 'Automatic', '41mm',
             'Iconic dive watch with a unidirectional rotatable Cerachrom bezel, 300m water resistance, and Oystersteel case.', 9500.00, 3),
            ('Omega Speedmaster Professional', 'Omega', 'Chronograph', 'Manual', '42mm',
             'The legendary Moonwatch worn during the Apollo missions, featuring the Calibre 3861 Co-Axial Master Chronometer.', 6800.00, 5),
            ('Seiko Prospex SKX007', 'Seiko', 'Diver', 'Automatic', '42mm',
             'Cult-classic automatic diver beloved for reliability, 200m ISO-rated water resistance, and timeless tool-watch character.', 380.00, 2),
            ('Jaeger-LeCoultre Reverso Classic', 'Jaeger-LeCoultre', 'Dress', 'Manual', '40mm',
             'Art Deco icon with a reversible rectangular steel case and guilloche silvered dial.', 8900.00, 1),
            ('Tudor Black Bay GMT', 'Tudor', 'GMT', 'Automatic', '41mm',
             'Dual-time traveler watch with burgundy and blue anodized bezel and 70-hour power reserve.', 4350.00, 4),
            ('IWC Pilot Chronograph 41', 'IWC', 'Pilot', 'Automatic', '41mm',
             'Precision cockpit instrument with vertical sub-dials, soft-iron inner case, and quick-change strap system.', 7400.00, 0),
        ]
        cursor.executemany(
            """
            INSERT INTO products (name, brand, category, movement, case_size, description, price, stock, image)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, NULL)
            """,
            sample_watches,
        )

    # Ensure every product has at least one price_history entry
    cursor.execute("""
        INSERT INTO price_history (product_id, price)
        SELECT p.id, p.price FROM products p
        LEFT JOIN price_history ph ON ph.product_id = p.id
        WHERE ph.id IS NULL
    """)

    conn.commit()
    cursor.close()
    conn.close()


# ── Auth & Logging Helpers ───────────────────────────────────────────────────

def create_token(user_id):
    return serializer.dumps({'user_id': user_id})


def decode_token(token):
    try:
        data = serializer.loads(token, max_age=TOKEN_MAX_AGE)
        return data.get('user_id')
    except (BadSignature, SignatureExpired):
        return None


def _load_current_user():
    auth_header = request.headers.get('Authorization', '')
    if not auth_header.startswith('Bearer '):
        return None
    token = auth_header.split(' ', 1)[1].strip()
    user_id = decode_token(token)
    if not user_id:
        return None
    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    cursor.execute(
        "SELECT id, name, email, role, avatar_color, bio, created_at FROM users WHERE id = %s",
        (user_id,),
    )
    user = cursor.fetchone()
    cursor.close()
    conn.close()
    if user and user['created_at']:
        user['created_at'] = user['created_at'].isoformat()
    return user


def auth_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        user = _load_current_user()
        if not user:
            return jsonify({'success': False, 'error': 'Authentication required.'}), 401
        g.current_user = user
        return f(*args, **kwargs)
    return decorated


def admin_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        user = _load_current_user()
        if not user:
            return jsonify({'success': False, 'error': 'Authentication required.'}), 401
        if user['role'] != 'admin':
            return jsonify({'success': False, 'error': 'Admin privileges required.'}), 403
        g.current_user = user
        return f(*args, **kwargs)
    return decorated


def log_activity(cursor, user_id, action, entity_type=None, entity_id=None, details=None):
    cursor.execute(
        """
        INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details)
        VALUES (%s, %s, %s, %s, %s)
        """,
        (user_id, action, entity_type, entity_id, details[:255] if details else None),
    )


def create_notification(cursor, user_id, title, message):
    cursor.execute(
        """
        INSERT INTO notifications (user_id, title, message)
        VALUES (%s, %s, %s)
        """,
        (user_id, title[:140], message[:255]),
    )


def serialize_product(p):
    p['price'] = float(p['price']) if p['price'] is not None else 0.0
    p['stock'] = int(p['stock']) if p.get('stock') is not None else 0
    p['avg_rating'] = round(float(p['avg_rating']), 1) if p.get('avg_rating') is not None else 0.0
    p['review_count'] = int(p.get('review_count') or 0)
    if p.get('created_at'):
        p['created_at'] = p['created_at'].isoformat()
    return p


# ── Health ───────────────────────────────────────────────────────────────────

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok', 'service': 'watch-zone-api'})


# ── Authentication & Profile ─────────────────────────────────────────────────

@app.route('/api/auth/register', methods=['POST'])
def register():
    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    email = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''

    errors = {}
    if not name or len(name) < 2:
        errors['name'] = 'Name must be at least 2 characters.'
    if not email or '@' not in email:
        errors['email'] = 'Please provide a valid email address.'
    if len(password) < 6:
        errors['password'] = 'Password must be at least 6 characters.'
    if errors:
        return jsonify({'success': False, 'errors': errors}), 400

    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT id FROM users WHERE email = %s", (email,))
        if cursor.fetchone():
            cursor.close()
            conn.close()
            return jsonify({'success': False, 'errors': {'email': 'Email is already registered.'}}), 409

        cursor.execute(
            """
            INSERT INTO users (name, email, password_hash, role, avatar_color)
            VALUES (%s, %s, %s, 'user', '#8b6914')
            """,
            (name, email, generate_password_hash(password)),
        )
        user_id = cursor.lastrowid
        log_activity(cursor, user_id, 'user_registered', 'user', user_id, f'{name} joined Watch Zone')
        create_notification(cursor, user_id, 'Welcome to Watch Zone', 'Explore curated timepieces, build your watchlist, and share collector reviews.')
        conn.commit()

        cursor.execute(
            "SELECT id, name, email, role, avatar_color, bio, created_at FROM users WHERE id = %s",
            (user_id,),
        )
        user = cursor.fetchone()
        if user and user['created_at']:
            user['created_at'] = user['created_at'].isoformat()
        cursor.close()
        conn.close()
        return jsonify({'success': True, 'token': create_token(user_id), 'user': user}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json() or {}
    email = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''

    if not email or not password:
        return jsonify({'success': False, 'error': 'Email and password are required.'}), 400

    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
        row = cursor.fetchone()
        if not row or not check_password_hash(row['password_hash'], password):
            cursor.close()
            conn.close()
            return jsonify({'success': False, 'error': 'Invalid email or password.'}), 401

        log_activity(cursor, row['id'], 'user_login', 'user', row['id'], f"{row['name']} signed in")
        conn.commit()
        cursor.close()
        conn.close()

        user = {
            'id': row['id'],
            'name': row['name'],
            'email': row['email'],
            'role': row['role'],
            'avatar_color': row['avatar_color'],
            'bio': row['bio'],
            'created_at': row['created_at'].isoformat() if row['created_at'] else None,
        }
        return jsonify({'success': True, 'token': create_token(row['id']), 'user': user})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/auth/me', methods=['GET'])
@auth_required
def get_me():
    return jsonify({'success': True, 'user': g.current_user})


@app.route('/api/auth/profile', methods=['PUT'])
@auth_required
def update_profile():
    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    bio = (data.get('bio') or '').strip()
    avatar_color = (data.get('avatar_color') or '#8b6914').strip()
    new_password = data.get('new_password') or ''

    if not name or len(name) < 2:
        return jsonify({'success': False, 'error': 'Name must be at least 2 characters.'}), 400
    if new_password and len(new_password) < 6:
        return jsonify({'success': False, 'error': 'New password must be at least 6 characters.'}), 400

    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        if new_password:
            cursor.execute(
                """
                UPDATE users SET name = %s, bio = %s, avatar_color = %s, password_hash = %s
                WHERE id = %s
                """,
                (name, bio, avatar_color, generate_password_hash(new_password), g.current_user['id']),
            )
        else:
            cursor.execute(
                "UPDATE users SET name = %s, bio = %s, avatar_color = %s WHERE id = %s",
                (name, bio, avatar_color, g.current_user['id']),
            )
        log_activity(cursor, g.current_user['id'], 'profile_updated', 'user', g.current_user['id'], 'Updated profile settings')
        conn.commit()
        cursor.execute(
            "SELECT id, name, email, role, avatar_color, bio, created_at FROM users WHERE id = %s",
            (g.current_user['id'],),
        )
        user = cursor.fetchone()
        if user and user['created_at']:
            user['created_at'] = user['created_at'].isoformat()
        cursor.close()
        conn.close()
        return jsonify({'success': True, 'user': user})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Products (Catalog, Search, Filter, Details, CRUD) ────────────────────────

@app.route('/api/products', methods=['GET'])
def get_products():
    search = request.args.get('search', '').strip()
    category = request.args.get('category', '').strip()
    movement = request.args.get('movement', '').strip()
    availability = request.args.get('availability', '').strip()
    min_price = request.args.get('min_price', '').strip()
    max_price = request.args.get('max_price', '').strip()
    sort = request.args.get('sort', 'newest').strip()

    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)

        where_clauses = []
        params = []

        if search:
            like_any = f"%{search}%"
            where_clauses.append("(p.name LIKE %s OR p.brand LIKE %s OR p.description LIKE %s OR p.category LIKE %s)")
            params.extend([like_any, like_any, like_any, like_any])
        if category and category.lower() != 'all':
            where_clauses.append("p.category = %s")
            params.append(category)
        if movement and movement.lower() != 'all':
            where_clauses.append("p.movement = %s")
            params.append(movement)
        if availability == 'in_stock':
            where_clauses.append("p.stock > 0")
        elif availability == 'low_stock':
            where_clauses.append("p.stock > 0 AND p.stock <= 2")
        elif availability == 'out_of_stock':
            where_clauses.append("p.stock = 0")
        if min_price:
            where_clauses.append("p.price >= %s")
            params.append(float(min_price))
        if max_price:
            where_clauses.append("p.price <= %s")
            params.append(float(max_price))

        where_sql = ("WHERE " + " AND ".join(where_clauses)) if where_clauses else ""

        if search:
            order_sql = "ORDER BY CASE WHEN p.name LIKE %s THEN 0 ELSE 1 END, p.name ASC"
            order_params = [f"{search}%"]
        elif sort == 'price_asc':
            order_sql = "ORDER BY p.price ASC"
            order_params = []
        elif sort == 'price_desc':
            order_sql = "ORDER BY p.price DESC"
            order_params = []
        elif sort == 'alpha':
            order_sql = "ORDER BY p.name ASC"
            order_params = []
        elif sort == 'top_rated':
            order_sql = "ORDER BY avg_rating DESC, review_count DESC, p.created_at DESC"
            order_params = []
        else:
            order_sql = "ORDER BY p.created_at DESC"
            order_params = []

        query = f"""
            SELECT
                p.id, p.name, p.brand, p.category, p.movement, p.case_size,
                p.description, p.price, p.stock, p.image, p.created_by, p.created_at,
                COALESCE(AVG(r.rating), 0) AS avg_rating,
                COUNT(r.id) AS review_count
            FROM products p
            LEFT JOIN reviews r ON r.product_id = p.id
            {where_sql}
            GROUP BY p.id
            {order_sql}
        """
        cursor.execute(query, tuple(params + order_params))
        products = [serialize_product(row) for row in cursor.fetchall()]

        cursor.close()
        conn.close()
        return jsonify({'success': True, 'products': products})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/products/<int:product_id>', methods=['GET'])
def get_product_detail(product_id):
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT
                p.id, p.name, p.brand, p.category, p.movement, p.case_size,
                p.description, p.price, p.stock, p.image, p.created_by, p.created_at,
                COALESCE(AVG(r.rating), 0) AS avg_rating,
                COUNT(r.id) AS review_count
            FROM products p
            LEFT JOIN reviews r ON r.product_id = p.id
            WHERE p.id = %s
            GROUP BY p.id
            """,
            (product_id,),
        )
        product = cursor.fetchone()
        if not product:
            cursor.close()
            conn.close()
            return jsonify({'success': False, 'error': 'Product not found'}), 404

        product = serialize_product(product)

        # Reviews
        cursor.execute(
            """
            SELECT r.id, r.product_id, r.user_id, r.rating, r.comment, r.created_at,
                   u.name AS user_name, u.avatar_color
            FROM reviews r
            JOIN users u ON u.id = r.user_id
            WHERE r.product_id = %s
            ORDER BY r.created_at DESC
            """,
            (product_id,),
        )
        reviews = cursor.fetchall()
        for rev in reviews:
            if rev['created_at']:
                rev['created_at'] = rev['created_at'].isoformat()

        # Price history
        cursor.execute(
            """
            SELECT id, price, recorded_at FROM price_history
            WHERE product_id = %s
            ORDER BY recorded_at ASC
            """,
            (product_id,),
        )
        price_history = cursor.fetchall()
        for ph in price_history:
            ph['price'] = float(ph['price'])
            if ph['recorded_at']:
                ph['recorded_at'] = ph['recorded_at'].isoformat()

        # Related products (same category or brand, excluding self)
        cursor.execute(
            """
            SELECT
                p.id, p.name, p.brand, p.category, p.movement, p.case_size,
                p.description, p.price, p.stock, p.image, p.created_at,
                COALESCE(AVG(r.rating), 0) AS avg_rating,
                COUNT(r.id) AS review_count
            FROM products p
            LEFT JOIN reviews r ON r.product_id = p.id
            WHERE p.id != %s AND (p.category = %s OR p.brand = %s)
            GROUP BY p.id
            ORDER BY (p.category = %s) DESC, p.created_at DESC
            LIMIT 4
            """,
            (product_id, product['category'], product['brand'], product['category']),
        )
        related = [serialize_product(r) for r in cursor.fetchall()]

        cursor.close()
        conn.close()
        return jsonify({
            'success': True,
            'product': product,
            'reviews': reviews,
            'price_history': price_history,
            'related': related,
        })
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/products', methods=['POST'])
def add_product():
    user = _load_current_user()
    try:
        data = request.get_json()
        if not data:
            return jsonify({'success': False, 'error': 'No data provided'}), 400

        name = (data.get('name') or '').strip()
        brand = (data.get('brand') or 'Independent').strip() or 'Independent'
        category = (data.get('category') or 'Luxury').strip() or 'Luxury'
        movement = (data.get('movement') or 'Automatic').strip() or 'Automatic'
        case_size = (data.get('case_size') or '40mm').strip() or '40mm'
        description = (data.get('description') or '').strip()
        price = data.get('price')
        stock = data.get('stock', 5)
        image = data.get('image') or ''

        errors = {}
        if not name:
            errors['name'] = 'Product name is required.'
        elif len(name) > 255:
            errors['name'] = 'Name must be 255 characters or fewer.'
        if not description:
            errors['description'] = 'Description is required.'
        try:
            price_val = float(price)
            if price_val < 0:
                errors['price'] = 'Price must be non-negative.'
        except (TypeError, ValueError):
            errors['price'] = 'Valid price is required.'
        try:
            stock_val = int(stock)
            if stock_val < 0:
                errors['stock'] = 'Stock must be 0 or greater.'
        except (TypeError, ValueError):
            errors['stock'] = 'Valid stock quantity is required.'

        if errors:
            return jsonify({'success': False, 'errors': errors}), 400

        conn = get_db()
        cursor = conn.cursor()
        cursor.execute(
            """
            INSERT INTO products (name, brand, category, movement, case_size, description, price, stock, image, created_by)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (name, brand, category, movement, case_size, description, price_val, stock_val, image or None, user['id'] if user else None),
        )
        new_id = cursor.lastrowid
        cursor.execute("INSERT INTO price_history (product_id, price) VALUES (%s, %s)", (new_id, price_val))
        log_activity(cursor, user['id'] if user else None, 'product_created', 'product', new_id, f'Added {name} (${price_val:,.2f})')
        create_notification(cursor, None, 'New Arrival in Catalog', f'{brand} {name} has been listed at ${price_val:,.2f}.')
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({'success': True, 'id': new_id, 'message': 'Timepiece added to catalog.'}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/products/<int:product_id>', methods=['PUT'])
@auth_required
def update_product(product_id):
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM products WHERE id = %s", (product_id,))
        existing = cursor.fetchone()
        if not existing:
            cursor.close()
            conn.close()
            return jsonify({'success': False, 'error': 'Product not found'}), 404

        if g.current_user['role'] != 'admin' and existing['created_by'] not in (None, g.current_user['id']):
            cursor.close()
            conn.close()
            return jsonify({'success': False, 'error': 'You do not have permission to edit this watch.'}), 403

        data = request.get_json() or {}
        name = (data.get('name') or existing['name']).strip()
        brand = (data.get('brand') or existing['brand']).strip()
        category = (data.get('category') or existing['category']).strip()
        movement = (data.get('movement') or existing['movement']).strip()
        case_size = (data.get('case_size') or existing['case_size']).strip()
        description = (data.get('description') or existing['description']).strip()
        price_val = float(data.get('price', existing['price']))
        stock_val = int(data.get('stock', existing['stock']))
        image = data.get('image', existing['image'])

        if not name or not description or price_val < 0 or stock_val < 0:
            cursor.close()
            conn.close()
            return jsonify({'success': False, 'error': 'Invalid product fields.'}), 400

        cursor.execute(
            """
            UPDATE products
            SET name=%s, brand=%s, category=%s, movement=%s, case_size=%s,
                description=%s, price=%s, stock=%s, image=%s
            WHERE id=%s
            """,
            (name, brand, category, movement, case_size, description, price_val, stock_val, image, product_id),
        )
        if float(existing['price']) != price_val:
            cursor.execute("INSERT INTO price_history (product_id, price) VALUES (%s, %s)", (product_id, price_val))
            create_notification(cursor, None, 'Price Update', f'{name} updated to {price_val:,.2f} €.')

        log_activity(cursor, g.current_user['id'], 'product_updated', 'product', product_id, f'Updated {name}')
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({'success': True, 'message': 'Timepiece updated.'})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/products/<int:product_id>', methods=['DELETE'])
def delete_product(product_id):
    user = _load_current_user()
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT id, name, created_by FROM products WHERE id = %s", (product_id,))
        existing = cursor.fetchone()
        if not existing:
            cursor.close()
            conn.close()
            return jsonify({'success': False, 'error': 'Product not found'}), 404

        if user and user['role'] != 'admin' and existing['created_by'] not in (None, user['id']):
            cursor.close()
            conn.close()
            return jsonify({'success': False, 'error': 'Permission denied.'}), 403

        cursor.execute("DELETE FROM products WHERE id = %s", (product_id,))
        log_activity(cursor, user['id'] if user else None, 'product_deleted', 'product', product_id, f"Removed {existing['name']}")
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({'success': True, 'message': 'Product deleted.'})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Favorites / Watchlist ────────────────────────────────────────────────────

@app.route('/api/favorites', methods=['GET'])
@auth_required
def get_favorites():
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT
                p.id, p.name, p.brand, p.category, p.movement, p.case_size,
                p.description, p.price, p.stock, p.image, p.created_at,
                COALESCE(AVG(r.rating), 0) AS avg_rating,
                COUNT(r.id) AS review_count
            FROM favorites f
            JOIN products p ON p.id = f.product_id
            LEFT JOIN reviews r ON r.product_id = p.id
            WHERE f.user_id = %s
            GROUP BY p.id, f.created_at
            ORDER BY f.created_at DESC
            """,
            (g.current_user['id'],),
        )
        items = [serialize_product(p) for p in cursor.fetchall()]
        cursor.close()
        conn.close()
        return jsonify({'success': True, 'favorites': items, 'ids': [i['id'] for i in items]})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/favorites/<int:product_id>', methods=['POST'])
@auth_required
def toggle_favorite(product_id):
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT id, name FROM products WHERE id = %s", (product_id,))
        prod = cursor.fetchone()
        if not prod:
            cursor.close()
            conn.close()
            return jsonify({'success': False, 'error': 'Product not found'}), 404

        cursor.execute(
            "SELECT id FROM favorites WHERE user_id = %s AND product_id = %s",
            (g.current_user['id'], product_id),
        )
        existing = cursor.fetchone()
        if existing:
            cursor.execute("DELETE FROM favorites WHERE id = %s", (existing['id'],))
            favorited = False
            log_activity(cursor, g.current_user['id'], 'favorite_removed', 'product', product_id, f"Removed {prod['name']} from watchlist")
        else:
            cursor.execute(
                "INSERT INTO favorites (user_id, product_id) VALUES (%s, %s)",
                (g.current_user['id'], product_id),
            )
            favorited = True
            log_activity(cursor, g.current_user['id'], 'favorite_added', 'product', product_id, f"Saved {prod['name']} to watchlist")

        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({'success': True, 'favorited': favorited})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Reviews & Ratings ────────────────────────────────────────────────────────

@app.route('/api/products/<int:product_id>/reviews', methods=['POST'])
@auth_required
def add_review(product_id):
    data = request.get_json() or {}
    comment = (data.get('comment') or '').strip()
    try:
        rating = int(data.get('rating', 0))
    except (TypeError, ValueError):
        rating = 0

    if rating < 1 or rating > 5:
        return jsonify({'success': False, 'error': 'Rating must be between 1 and 5.'}), 400
    if not comment or len(comment) < 3:
        return jsonify({'success': False, 'error': 'Review comment must be at least 3 characters.'}), 400

    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT id, name FROM products WHERE id = %s", (product_id,))
        prod = cursor.fetchone()
        if not prod:
            cursor.close()
            conn.close()
            return jsonify({'success': False, 'error': 'Product not found'}), 404

        cursor.execute(
            "INSERT INTO reviews (product_id, user_id, rating, comment) VALUES (%s, %s, %s, %s)",
            (product_id, g.current_user['id'], rating, comment),
        )
        rev_id = cursor.lastrowid
        log_activity(cursor, g.current_user['id'], 'review_added', 'product', product_id, f"Rated {prod['name']} ({rating}/5)")
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({'success': True, 'id': rev_id}), 201
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/reviews/<int:review_id>', methods=['DELETE'])
@auth_required
def delete_review(review_id):
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT id, user_id FROM reviews WHERE id = %s", (review_id,))
        rev = cursor.fetchone()
        if not rev:
            cursor.close()
            conn.close()
            return jsonify({'success': False, 'error': 'Review not found'}), 404

        if g.current_user['role'] != 'admin' and rev['user_id'] != g.current_user['id']:
            cursor.close()
            conn.close()
            return jsonify({'success': False, 'error': 'Permission denied.'}), 403

        cursor.execute("DELETE FROM reviews WHERE id = %s", (review_id,))
        log_activity(cursor, g.current_user['id'], 'review_deleted', 'review', review_id, 'Deleted a review')
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({'success': True})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Notifications & User Dashboard ───────────────────────────────────────────

@app.route('/api/notifications', methods=['GET'])
def get_notifications():
    user = _load_current_user()
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        if user:
            cursor.execute(
                """
                SELECT id, title, message, is_read, created_at FROM notifications
                WHERE user_id = %s OR user_id IS NULL
                ORDER BY created_at DESC LIMIT 20
                """,
                (user['id'],),
            )
        else:
            cursor.execute(
                """
                SELECT id, title, message, is_read, created_at FROM notifications
                WHERE user_id IS NULL
                ORDER BY created_at DESC LIMIT 10
                """
            )
        notes = cursor.fetchall()
        for n in notes:
            n['is_read'] = bool(n['is_read'])
            if n['created_at']:
                n['created_at'] = n['created_at'].isoformat()
        cursor.close()
        conn.close()
        return jsonify({'success': True, 'notifications': notes})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/notifications/read', methods=['PUT'])
@auth_required
def mark_notifications_read():
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute(
            "UPDATE notifications SET is_read = TRUE WHERE user_id = %s OR user_id IS NULL",
            (g.current_user['id'],),
        )
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({'success': True})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/dashboard', methods=['GET'])
@auth_required
def get_user_dashboard():
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)
        uid = g.current_user['id']

        cursor.execute("SELECT COUNT(*) AS cnt FROM favorites WHERE user_id = %s", (uid,))
        fav_count = cursor.fetchone()['cnt']

        cursor.execute("SELECT COUNT(*) AS cnt FROM reviews WHERE user_id = %s", (uid,))
        rev_count = cursor.fetchone()['cnt']

        cursor.execute("SELECT COUNT(*) AS cnt, COALESCE(SUM(price), 0) AS total FROM products WHERE created_by = %s", (uid,))
        own_stats = cursor.fetchone()

        cursor.execute(
            """
            SELECT action, entity_type, entity_id, details, created_at
            FROM activity_logs
            WHERE user_id = %s
            ORDER BY created_at DESC LIMIT 15
            """,
            (uid,),
        )
        activities = cursor.fetchall()
        for a in activities:
            if a['created_at']:
                a['created_at'] = a['created_at'].isoformat()

        # Personalized recommendations based on favorite categories
        cursor.execute(
            """
            SELECT DISTINCT p.category FROM favorites f
            JOIN products p ON p.id = f.product_id
            WHERE f.user_id = %s
            """,
            (uid,),
        )
        fav_cats = [r['category'] for r in cursor.fetchall()]

        if fav_cats:
            placeholders = ','.join(['%s'] * len(fav_cats))
            cursor.execute(
                f"""
                SELECT p.id, p.name, p.brand, p.category, p.movement, p.case_size,
                       p.description, p.price, p.stock, p.image, p.created_at,
                       COALESCE(AVG(r.rating), 0) AS avg_rating,
                       COUNT(r.id) AS review_count
                FROM products p
                LEFT JOIN reviews r ON r.product_id = p.id
                WHERE p.category IN ({placeholders})
                  AND p.id NOT IN (SELECT product_id FROM favorites WHERE user_id = %s)
                GROUP BY p.id
                ORDER BY avg_rating DESC, p.created_at DESC
                LIMIT 4
                """,
                tuple(fav_cats + [uid]),
            )
            recommendations = [serialize_product(p) for p in cursor.fetchall()]
        else:
            cursor.execute(
                """
                SELECT p.id, p.name, p.brand, p.category, p.movement, p.case_size,
                       p.description, p.price, p.stock, p.image, p.created_at,
                       COALESCE(AVG(r.rating), 0) AS avg_rating,
                       COUNT(r.id) AS review_count
                FROM products p
                LEFT JOIN reviews r ON r.product_id = p.id
                GROUP BY p.id
                ORDER BY avg_rating DESC, p.created_at DESC
                LIMIT 4
                """
            )
            recommendations = [serialize_product(p) for p in cursor.fetchall()]

        cursor.close()
        conn.close()
        return jsonify({
            'success': True,
            'stats': {
                'favorites_count': fav_count,
                'reviews_count': rev_count,
                'listed_count': own_stats['cnt'],
                'listed_value': float(own_stats['total'] or 0),
            },
            'activities': activities,
            'recommendations': recommendations,
        })
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# ── Admin Overview & Management ──────────────────────────────────────────────

@app.route('/api/admin/overview', methods=['GET'])
@admin_required
def admin_overview():
    try:
        conn = get_db()
        cursor = conn.cursor(dictionary=True)

        cursor.execute("SELECT COUNT(*) AS total_products, COALESCE(SUM(price * stock), 0) AS inventory_value, COALESCE(SUM(stock), 0) AS total_units FROM products")
        prod_stats = cursor.fetchone()

        cursor.execute("SELECT COUNT(*) AS total_users FROM users")
        user_count = cursor.fetchone()['total_users']

        cursor.execute("SELECT COUNT(*) AS total_reviews, COALESCE(AVG(rating), 0) AS avg_rating FROM reviews")
        rev_stats = cursor.fetchone()

        cursor.execute("SELECT category, COUNT(*) AS count, COALESCE(AVG(price), 0) AS avg_price FROM products GROUP BY category ORDER BY count DESC")
        by_category = cursor.fetchall()
        for c in by_category:
            c['avg_price'] = round(float(c['avg_price']), 2)

        cursor.execute("SELECT id, name, email, role, avatar_color, created_at FROM users ORDER BY created_at DESC")
        users = cursor.fetchall()
        for u in users:
            if u['created_at']:
                u['created_at'] = u['created_at'].isoformat()

        cursor.execute(
            """
            SELECT r.id, r.product_id, r.rating, r.comment, r.created_at,
                   u.name AS user_name, p.name AS product_name
            FROM reviews r
            JOIN users u ON u.id = r.user_id
            JOIN products p ON p.id = r.product_id
            ORDER BY r.created_at DESC LIMIT 20
            """
        )
        recent_reviews = cursor.fetchall()
        for rr in recent_reviews:
            if rr['created_at']:
                rr['created_at'] = rr['created_at'].isoformat()

        cursor.execute(
            """
            SELECT a.id, a.action, a.entity_type, a.entity_id, a.details, a.created_at,
                   u.name AS user_name
            FROM activity_logs a
            LEFT JOIN users u ON u.id = a.user_id
            ORDER BY a.created_at DESC LIMIT 30
            """
        )
        activities = cursor.fetchall()
        for a in activities:
            if a['created_at']:
                a['created_at'] = a['created_at'].isoformat()

        cursor.close()
        conn.close()
        return jsonify({
            'success': True,
            'stats': {
                'total_products': prod_stats['total_products'],
                'inventory_value': float(prod_stats['inventory_value'] or 0),
                'total_units': int(prod_stats['total_units'] or 0),
                'total_users': user_count,
                'total_reviews': rev_stats['total_reviews'],
                'avg_rating': round(float(rev_stats['avg_rating'] or 0), 2),
            },
            'by_category': by_category,
            'users': users,
            'recent_reviews': recent_reviews,
            'activities': activities,
        })
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/admin/users/<int:user_id>', methods=['PUT'])
@admin_required
def admin_update_user_role(user_id):
    data = request.get_json() or {}
    role = data.get('role')
    if role not in ('user', 'admin'):
        return jsonify({'success': False, 'error': 'Role must be user or admin.'}), 400
    if user_id == g.current_user['id'] and role != 'admin':
        return jsonify({'success': False, 'error': 'Cannot demote yourself.'}), 400

    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("UPDATE users SET role = %s WHERE id = %s", (role, user_id))
        log_activity(cursor, g.current_user['id'], 'user_role_updated', 'user', user_id, f'Changed role to {role}')
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({'success': True})
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


if __name__ == '__main__':
    init_db()
    app.run(debug=True, port=5000)
