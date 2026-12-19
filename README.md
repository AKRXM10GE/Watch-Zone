# WATCH ZONE — Curated Horology & Collector Platform

A full-stack luxury & collector watch platform built with **React 18**, **Python (Flask)**, and **MySQL**.

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | React 18, jQuery (live AJAX search), Custom CSS3 (Light & Dark themes) |
| **Backend** | Python 3, Flask 3, Flask-CORS, Werkzeug, itsdangerous |
| **Database** | MySQL 8 |
| **Typography** | Cormorant Garamond & Plus Jakarta Sans |

---

## Key Features

- **Light & Dark Mode**: Theme switcher in the header with `localStorage` persistence.
- **Explore & Smart Filtering**: Debounced live search, category chips (`Diver`, `Chronograph`, `Dress`, `GMT`, `Pilot`, `Sport`, `Luxury`), movement filter, availability filter, max price filter, sorting (`Newest`, `Top Rated`, `Price`), and Grid/List views.
- **Watch Detail Modal**: Click any watch to view full specifications, stock status, SVG price-history sparkline, related watches, and collector reviews & ratings.
- **Side-by-Side Comparison**: Compare up to 3 watches simultaneously across brand, price, category, movement, case size, availability, and rating.
- **Collector Authentication & Dashboard**: Register/Sign In, save watches to a personal **Watchlist**, view personalized recommendations, track activity history, and customize your profile.
- **Admin Control Center**: Catalog valuation KPIs, category analytics chart, user role management (`user` / `admin`), review moderation, and system activity logs.
- **Notifications Center**: Real-time catalog arrival and price update notifications.
- **50 Illustrated Sample Watches**: Pre-seeded in `backend/schema.sql` with custom SVG watch dial artwork.

---

## Project Structure

```
watch-catalog_v3/
├── backend/
│   ├── app.py              # Flask REST API, auth, auto-migration & seeding
│   ├── requirements.txt    # Python dependencies
│   └── schema.sql          # MySQL schema + 50 illustrated sample watches
├── public/
│   └── index.html          # HTML shell & Google Fonts
├── src/
│   ├── api.js              # Authenticated fetch helper
│   ├── App.js / App.css    # Root app, routing state, theme & session management
│   ├── index.css           # Design tokens (Light & Dark themes)
│   └── components/
│       ├── Header.js / Header.css
│       ├── ViewProducts.js / ViewProducts.css
│       ├── ProductCard.js / ProductCard.css
│       ├── ProductModal.js / ProductModal.css
│       ├── AddProduct.js / AddProduct.css
│       ├── AuthModal.js / AuthModal.css
│       ├── CompareModal.js / CompareModal.css
│       ├── UserDashboard.js
│       ├── AdminDashboard.js
│       └── Dashboard.css
├── .gitignore
├── package.json
└── README.md
```

---

## Setup & Run

### 1. Database (MySQL)

Initialize the database and load the 50 sample watches:

**PowerShell (Windows):**
```powershell
cd backend
mysql -u root -p -e "source schema.sql"
```

**macOS / Linux (Bash):**
```bash
mysql -u root -p < backend/schema.sql
```

### 2. Backend (Flask API)

```powershell
cd backend
pip install -r requirements.txt

# Set MySQL credentials (adjust to match your local MySQL setup)
$env:DB_HOST="localhost"
$env:DB_USER="root"
$env:DB_PASSWORD="your_mysql_password"
$env:DB_NAME="watch_catalog"

python app.py
# → Running on http://localhost:5000
```

> **Default Admin Account** (auto-created on first run):  
> Email: `admin@watchzone.io` · Password: `Admin123!`

### 3. Frontend (React)

Open a second terminal in the project root:

```powershell
npm install
npm start
# → Opens http://localhost:3000
```

---

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/health` | Public | Health check |
| `POST` | `/api/auth/register` | Public | Register a collector account |
| `POST` | `/api/auth/login` | Public | Sign in and receive token |
| `GET` | `/api/auth/me` | User | Get current user profile |
| `PUT` | `/api/auth/profile` | User | Update profile & password |
| `GET` | `/api/products` | Public | List/search/filter watches |
| `GET` | `/api/products/:id` | Public | Watch details, reviews, price history & related |
| `POST` | `/api/products` | Public/User | Add a new watch |
| `PUT` | `/api/products/:id` | Owner/Admin | Update watch details |
| `DELETE` | `/api/products/:id` | Owner/Admin | Remove a watch |
| `GET` | `/api/favorites` | User | Get saved watchlist |
| `POST` | `/api/favorites/:id` | User | Toggle watch in watchlist |
| `POST` | `/api/products/:id/reviews` | User | Post a rating & review |
| `DELETE` | `/api/reviews/:id` | Owner/Admin | Delete a review |
| `GET` | `/api/notifications` | Public/User | Fetch notifications |
| `PUT` | `/api/notifications/read` | User | Mark notifications as read |
| `GET` | `/api/dashboard` | User | Collector stats, activity & recommendations |
| `GET` | `/api/admin/overview` | Admin | Platform KPIs, users & moderation data |
| `PUT` | `/api/admin/users/:id` | Admin | Update user role |
