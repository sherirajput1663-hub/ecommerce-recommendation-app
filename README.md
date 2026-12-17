---
title: ShopAI Recommendation API
sdk: docker
app_port: 7860
---

# ShopAI — AI-Based E-Commerce Recommendation System

ShopAI is a full-stack shopping application with a React and TypeScript storefront, a Python FastAPI backend, and a PostgreSQL database. Customers can browse and shop with personalized recommendations, while administrators use a separate portal to manage the catalog and review store activity.

> Checkout saves an order in the database. No payment is collected or processed.

## Contents

- [Features](#features)
- [Technology and languages](#technology-and-languages)
- [Requirements](#requirements)
- [Quick start on Windows](#quick-start-on-windows)
- [Environment configuration](#environment-configuration)
- [Customer guide](#customer-guide)
- [Administrator guide](#administrator-guide)
- [How recommendations work](#how-recommendations-work)
- [Database and API](#database-and-api)
- [Dependencies](#dependencies)
- [Tests and production notes](#tests-and-production-notes)
- [Project structure](#project-structure)

## Features

- Separate customer and administrator sign-in modes.
- Customer registration; public registration always creates a customer account.
- Responsive product catalog with category filtering and search.
- Customer cart and wishlist persisted to the database when signed in.
- Order creation from the cart, including saved order items and purchase activity.
- Customer dashboard with AI picks, shopping metrics, interest signals, recent activity, and quick links.
- Administrator dashboard with catalog management, analytics, recent customer activity, and orders.
- Product similarity and frequently-bought-together suggestions.
- A sample catalog seeded automatically on backend startup. The source catalog contains 38 products across Electronics, Footwear, Apparel, Accessories, Home, Fitness, Beauty, Pets, Toys, Stationery, and Travel. Existing product records are retained; missing seed products are added without duplicating matching names.
- JWT-based API authentication and Argon2 password hashing.

## Technology and languages

| Area | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8 |
| Frontend styling | Tailwind CSS 4 |
| Frontend icons | Lucide React |
| Backend | Python 3.10+, FastAPI, Uvicorn |
| Database access | SQLAlchemy 2 |
| Database | PostgreSQL with Psycopg 3 |
| Recommendations | scikit-learn, NumPy, Pandas |
| Authentication | JWT (python-jose) and Argon2 (pwdlib) |
| Languages | TypeScript/TSX, Python, CSS, SQL, JSON |

## Requirements

- Windows PowerShell (commands below use PowerShell syntax).
- Node.js compatible with Vite 8 (Node.js 20.19+ or 22.12+).
- Python 3.10 or later.
- PostgreSQL server and a database/user for ShopAI.
- Internet access if you want to load the remote product photos used by the sample catalog.

## Quick start on Windows

### 1. Configure PostgreSQL

Create a PostgreSQL database for the app. For example, from `psql` as a database administrator:

```sql
CREATE USER shopai_app WITH PASSWORD 'choose-a-strong-password';
CREATE DATABASE shopai OWNER shopai_app;
```

Use your own strong password; do not copy this example password.

### 2. Configure the backend environment

From the project root, copy the safe template and edit the new local file:

```powershell
Copy-Item backend\.env.example backend\.env
notepad backend\.env
```

Set `DATABASE_URL`, `SECRET_KEY`, `CORS_ORIGINS`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` as described in [Environment configuration](#environment-configuration). Never publish the contents of `backend\.env`.

### 3. Install backend dependencies and start the API

Run these commands from the project root:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

On its first startup, the API creates the database tables and seeds the sample products. The administrator configured with `ADMIN_EMAIL` and `ADMIN_PASSWORD` is created if that account does not already exist. The process must remain running while you use the website.

### 4. Install frontend dependencies and start the website

Open a second PowerShell terminal in the project root:

```powershell
npm install
npm run dev
```

Open the Vite address shown in the terminal, normally `http://localhost:5173`. The frontend sends API requests to `http://localhost:8000`.

### 5. Check the services

- API health and database connection: `http://localhost:8000/api/health`
- Interactive API documentation: `http://localhost:8000/docs`
- Frontend: the Vite URL, normally `http://localhost:5173`

The health endpoint should return a connected database status. If the backend source changes while Uvicorn is running with `--reload`, it reloads automatically.

## Deploy the live website

The public domain shown in the supplied screenshot was serving the development HTML (`/src/main.tsx`) rather than a Vite production build. That is why the browser shows a blank page: browsers cannot run the unbuilt TSX source and its development imports as the deployed site. Deploy the generated `dist` output, not the project root and not the `src` directory.

### Deploy the frontend to Vercel

The root `vercel.json` configures Vercel to build this Vite app into `dist` and serve `index.html` for frontend routes.

1. Push the project to a Git provider supported by Vercel, then import that repository in the Vercel dashboard. Keep the project root as the **Root Directory**.
2. Before deploying, deploy the FastAPI backend and PostgreSQL database to a Python-capable host. Vercel will host this project’s frontend; the backend needs a public HTTPS URL.
3. In the Vercel project settings, add the environment variable `VITE_API_URL` with the backend origin only, for example `https://your-api-host.example` (do not append `/api`). Set it for the **Production**, **Preview**, and **Development** environments as needed. This value is bundled into the site during its build.
4. Deploy or redeploy the Vercel project. In the backend host settings, set `CORS_ORIGINS` to the exact deployed frontend origin, such as `https://your-project.vercel.app`, and configure the backend’s private database and authentication variables there.
5. Check `https://your-api-host.example/api/health`, then open the Vercel deployment and verify the catalog loads. If you change `VITE_API_URL`, trigger a new deployment.

### Build the frontend for hosting

1. Make sure the FastAPI backend and PostgreSQL database are deployed and reachable from the public internet over HTTPS. A local `localhost:8000` API is not reachable by website visitors. If the hosting plan cannot run Python/FastAPI, host the API on a Python-capable service and keep the frontend on the static host.
2. From the project root, copy `.env.production.example` to `.env.production` and set `VITE_API_URL` to the public origin of the deployed FastAPI API. The value is the origin only, without an `/api` suffix. For example:

   ```dotenv
   VITE_API_URL=https://api.your-domain.example
   ```

   If the API is reverse-proxied on the same origin as the website, set this to the website origin instead, for example `https://fyp.codinggate.pk`. Vite embeds this value into the frontend at build time; changing a hosting-panel variable after uploading does not update an already-built site.
3. Build the production files:

   ```powershell
   npm ci
   npm run build
   ```

4. Upload the **contents** of the generated `dist` directory to the domain's document root (often named `public_html`). Do not upload the repository root as the website, and do not point the web server at `src`. The `public\.htaccess` SPA fallback is copied into `dist` by Vite for Apache-compatible hosting. If the host uses Nginx or another server, configure its equivalent fallback to serve `index.html` for frontend routes.
5. Confirm the deployed page source loads bundled files from `/assets/` and does not contain a script path such as `/src/main.tsx`. Hard-refresh or clear the host/CDN cache after replacing the files.

### Deploy the API and database

- The FastAPI backend must run as a persistent ASGI application using the host's supported Python application setup or another Python-capable service. Configure its production environment variables privately; do not upload `backend\.env` into the public web root.
- Point backend `DATABASE_URL` at a PostgreSQL database reachable from the backend host. Do not use a local-only database URL for a remote deployment.
- Set backend `CORS_ORIGINS` to the exact frontend origin, including scheme, for example `https://fyp.codinggate.pk` (no trailing slash). Include additional origins only if needed.
- Set a strong private `SECRET_KEY`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in the backend host's environment. Do not put backend secrets in `.env.production`, frontend code, or `VITE_*` variables; frontend build variables are visible to website visitors.
- Verify `https://<your-api-host>/api/health` reports a connected database, then test product loading, customer sign-in, and admin sign-in on the deployed frontend.

The frontend defaults to `http://localhost:8000` only during Vite development. In a production build, it uses `VITE_API_URL`, or the website's own origin if that variable is unset. The same-origin fallback requires the web host to reverse-proxy `/api` requests to FastAPI.

### Free demo deployment with Hugging Face and Neon

The root `Dockerfile` runs the FastAPI service on Hugging Face Spaces. Create a free PostgreSQL database on Neon, then create a **blank Docker Space**. Add these values in the Space's **Settings → Variables and secrets**:

- `DATABASE_URL`: Neon connection string, using the `postgresql://` URL Neon provides.
- `SECRET_KEY`: a private random string of at least 32 characters.
- `CORS_ORIGINS`: `https://sherirajput1663-hub.github.io`
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: private credentials for the administrator account.

In the GitHub repository, add the `HF_TOKEN` secret (a Hugging Face write token) and an `HF_SPACE` Actions variable with the Space ID, in `username/space-name` format, under **Settings → Secrets and variables → Actions**. Run **Deploy API to Hugging Face**. Verify `https://<your-space-name>.hf.space/api/health`.

Then add an Actions variable named `VITE_API_URL` with the Space origin only (for example, `https://your-space-name.hf.space`). Rerun **Deploy to GitHub Pages** to rebuild the frontend with the API URL.

Free services can sleep or impose usage limits. Keep database and authentication credentials in the hosting provider's secret settings; never put them in the repository or a `VITE_*` variable.

## Environment configuration

`backend\.env.example` documents the variables. Create `backend\.env` locally; do not commit or share it.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | SQLAlchemy connection string. PostgreSQL example format: `postgresql+psycopg://shopai_app:YOUR_PASSWORD@localhost:5432/shopai`. URL-encode special characters in a password when required. |
| `SECRET_KEY` | Private signing key used for JWT access tokens. Use a randomly generated secret of at least 32 characters. |
| `ACCESS_TOKEN_MINUTES` | JWT lifetime in minutes; defaults to `60` if omitted. |
| `CORS_ORIGINS` | Comma-separated frontend origins allowed by the API. Local Vite default: `http://localhost:5173`. |
| `ADMIN_EMAIL` | Email for the administrator account bootstrapped at API startup. |
| `ADMIN_PASSWORD` | Password for the bootstrapped administrator. Use a strong private value. |

The application does not print credentials as part of normal setup. If credentials have been shared, rotate them.

## Customer guide

1. Open the website. Signed-out visitors are shown the sign-in screen.
2. Select **Customer** to sign in or create a customer account. Use **Register/Create account** for a new account.
3. After sign-in, browse the catalog, search products, and filter by category.
4. Open product details, view similar products, and explore recommendations.
5. Add products to your cart or wishlist. Signed-in customer data is associated with that customer account.
6. Place an order from the cart. ShopAI saves the order and item details, empties the cart, and records purchase activity. This is not a payment transaction.
7. Use the customer dashboard to see recommendations, cart and wishlist counts, recent activity, and interest insights.
8. Use **Sign out** to return to the sign-in page. Customer and admin accounts must use their respective sign-in modes.

Guests can browse the public catalog and recommendations, but sign-in is required for account-specific features such as saved cart/wishlist data and checkout.

## Administrator guide

1. Configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the private `backend\.env` file before starting the API.
2. Open the website and select **Admin** on the sign-in screen.
3. Sign in with the bootstrapped administrator account. Customer accounts cannot access admin endpoints or the admin portal.
4. Use the admin dashboard to:
   - Add and remove products from the catalog.
   - Review catalog counts and customer activity analytics.
   - Inspect recent customer activity and saved orders.
5. Sign out to return to the sign-in page.

Public registration only creates customer accounts; it does not offer a way to create an administrator. The backend checks the user role for admin API access as well as the frontend showing a separate admin workspace.

## How recommendations work

The recommendation code is in `backend\app\recommendations.py`.

- **Content-based recommendations:** product category, name, description, and tags are transformed to TF-IDF vectors. Cosine similarity compares products with a customer's interaction profile.
- **Collaborative filtering:** customer activity and purchases are combined into a user/product interaction matrix. Cosine similarity finds shoppers with overlapping interactions and scores products those shoppers engaged with.
- **Ranking blend:** when collaborative scores are available, the combined ranking uses 60% content similarity, 20% collaborative score, 10% purchase popularity, and 10% product rating. Without collaborative scores, it uses 75% content, 15% popularity, and 10% rating.
- **Activity weights:** view = 1, wishlist = 3, cart = 5, purchase = 8. Stronger actions contribute more to a customer's recommendation profile.
- **Similar products:** TF-IDF and cosine similarity compare the selected product to the rest of the catalog.
- **Frequently bought together:** order history is used when available; the sample `bought_with` relationships and category/rating fallback help when there is no purchase history.

Recommendations are generated from the current product catalog and recorded activity; they are not generated by an external AI service.

## Database and API

SQLAlchemy models are defined in `backend\app\models.py`. The main tables are:

| Table | Stores |
| --- | --- |
| `users` | Customer and admin identity, email, password hash, and role |
| `products` | Product catalog, pricing, ratings, descriptions, tags, and recommendation relationships |
| `activities` | User product views, wishlist/cart actions, and purchases |
| `cart_entries` | Per-customer cart quantities |
| `wishlist_entries` | Per-customer saved products |
| `orders` | Customer, total, and order timestamp |
| `order_items` | Product snapshot, price, and quantity for each order |

The application currently uses SQLAlchemy `create_all` at startup to create missing tables and a seed routine to add missing sample products. It does not include a versioned schema migration system. Back up the database before making manual schema changes.

### Main API routes

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Check API and database connectivity |
| `POST` | `/api/auth/register` | Public | Create a customer account |
| `POST` | `/api/auth/login` | Public | Sign in as an existing customer or admin |
| `GET` | `/api/auth/me` | Signed in | Read the current account |
| `GET` | `/api/products` | Public | List/search/filter products |
| `POST` | `/api/products` | Admin | Add a product |
| `DELETE` | `/api/products/{product_id}` | Admin | Remove a product |
| `POST` | `/api/activities` | Signed in | Record product activity |
| `GET` | `/api/recommendations` | Public/optional user | Get ranked product recommendations |
| `GET` | `/api/recommendations/{product_id}/similar` | Public | Get similar products |
| `GET` | `/api/recommendations/{product_id}/bundles` | Public | Get frequently-bought-together suggestions |
| `GET`, `POST` | `/api/cart`, `/api/cart/items` | Signed in | View cart and add items |
| `PUT` | `/api/cart/items/{product_id}` | Signed in | Change quantity or remove a cart item |
| `GET` | `/api/wishlist` | Signed in | View wishlist |
| `POST`, `DELETE` | `/api/wishlist/{product_id}` | Signed in | Add or remove a wishlist item |
| `POST` | `/api/orders` | Signed in | Create an order from the cart |
| `GET` | `/api/admin/activities` | Admin | Review customer activity |
| `GET` | `/api/admin/analytics` | Admin | Review store summary analytics |
| `GET` | `/api/admin/orders` | Admin | Review saved orders |

The API uses bearer JWTs for authenticated requests. The frontend stores its access token in browser `sessionStorage`.

## Dependencies

### Frontend runtime dependencies

Declared in `package.json`:

| Package | Purpose |
| --- | --- |
| `react` `^19.3.1`, `react-dom` `^19.3.1` | UI components and browser rendering |
| `lucide-react` `^1.84.0` | Interface icons |
| `tailwindcss` `^4.3.5` | Utility-first styling |
| `@tailwindcss/vite` `^4.3.5` | Tailwind CSS integration with Vite |

### Frontend development dependencies

| Package | Purpose |
| --- | --- |
| `vite` `^8.4.0` | Development server and production bundler |
| `@vitejs/plugin-react` `^6.3.0` | React integration for Vite |
| `typescript` `~7.0.2` | Type checking and TypeScript compilation |
| `@types/react` `^19.3.0`, `@types/react-dom` `^19.3.0`, `@types/node` `^26.6.6` | TypeScript type definitions |
| `oxlint` `^1.94.0` | JavaScript/TypeScript linting |

### Backend Python dependencies

Declared in `backend\requirements.txt`:

| Package | Purpose |
| --- | --- |
| `fastapi` `>=0.115,<1` | HTTP API framework and request validation |
| `uvicorn[standard]` `>=0.34,<1` | ASGI server for running FastAPI |
| `SQLAlchemy` `>=2.0,<3` | ORM, database models, and database queries |
| `psycopg[binary]` `>=3.2,<4` | PostgreSQL driver |
| `python-jose[cryptography]` `>=3.3,<4` | JWT creation and verification |
| `pwdlib[argon2]` `>=0.2,<1` | Secure password hashing and verification |
| `python-dotenv` `>=1,<2` | Load local environment variables from `.env` |
| `email-validator` `>=2.2,<3` | Email address validation for API schemas |
| `scikit-learn` `>=1.6,<2` | TF-IDF vectorization and cosine similarity |
| `numpy` `>=2,<3` | Recommendation score and vector calculations |
| `pandas` `>=2.2,<4` | User/product interaction matrix for collaborative filtering |

`npm install` resolves the JavaScript dependency tree using `package-lock.json`. `pip install -r backend\requirements.txt` installs the Python dependencies.

## Tests and production notes

Run frontend checks from the project root:

```powershell
npm run build
npm run lint
```

Run backend unit tests from the backend directory:

```powershell
Set-Location backend
python -m unittest discover -s tests -v
```

For production, use HTTPS, private strong secrets, restricted CORS origins, database backups, and a managed schema migration workflow. Do not expose the development server publicly. The included Uvicorn `--reload` option is for local development.

## Project structure

```text
.
├── backend
│   ├── app
│   │   ├── database.py          # SQLAlchemy engine and sessions
│   │   ├── main.py              # FastAPI app and API routes
│   │   ├── models.py            # Database tables and relationships
│   │   ├── recommendations.py   # Recommendation algorithms
│   │   ├── schemas.py           # API request and response schemas
│   │   ├── security.py          # Password and JWT utilities
│   │   └── seed.py              # Administrator bootstrap and sample catalog
│   ├── tests                   # Backend unit tests
│   ├── .env.example            # Safe environment-variable template
│   └── requirements.txt        # Python dependencies
├── public                      # Static public assets
├── src
│   ├── api.ts                  # Frontend API client and TypeScript types
│   ├── App.tsx                 # Storefront, customer portal, admin portal
│   ├── App.css                 # App-level styles
│   ├── index.css               # Global styles and Tailwind import
│   └── main.tsx                # React application entry point
├── package.json                # Frontend scripts and dependencies
└── README.md
```
