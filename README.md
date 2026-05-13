# Sample Project

This is a lightweight starter app for the agent workflow.

## Structure

```text
backend/
  Django and Django REST Framework starter structure

frontend/
  Vite and React starter structure
```

## Backend Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

## Frontend Setup

```powershell
cd frontend
npm install
npm run dev
```

The backend is configured to expose a simple health endpoint at `/api/health/`.

## Deploy to a Public URL

This project is ready for a two-service deployment:

- `backend/` as the Django API service.
- `frontend/` as the React static site.

The included `render.yaml` can be used as a Render blueprint if this `sample_project` folder is the repository root. It creates:

- `pal-maritime-api` for Django.
- `pal-maritime` for the frontend.
- `pal-maritime-db` for PostgreSQL.

Required production environment values:

```text
DEBUG=False
SECRET_KEY=<generated secure value>
ALLOWED_HOSTS=<backend-hostname>
CORS_ALLOWED_ORIGINS=<frontend-url>
CSRF_TRUSTED_ORIGINS=<frontend-url>
DATABASE_URL=<postgres connection string>
```

Frontend environment:

```text
VITE_API_BASE_URL=<backend-api-url>
```

After deployment, run migrations and seed demo data if needed:

```powershell
python manage.py migrate
python manage.py seed_pal_demo
```
