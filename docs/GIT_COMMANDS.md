# Push to GitHub in sections

Create an empty repository on GitHub first, then run these from the project folder.

```bash
git init
git branch -M main
git remote add origin https://github.com/SafkhanCader/riyad-al-quran.git
```

## 1. Project setup

```bash
git add .gitignore
git add .gitattributes
git add .dockerignore
git add Dockerfile
git add README.md
git add docs/GIT_COMMANDS.md
git commit -m "Add project setup and documentation"
git push -u origin main
```

## 2. Backend core

```bash
git add backend/requirements.txt
git add backend/requirements-dev.txt
git add backend/.env.example
git add backend/alembic.ini
git add backend/migrations/env.py
git add backend/migrations/script.py.mako
git add backend/migrations/versions/0001_initial.py
git add backend/app/__init__.py
git add backend/app/models.py
git add backend/app/schemas.py
git add backend/app/core/__init__.py
git add backend/app/core/config.py
git add backend/app/core/db.py
git add backend/app/core/deps.py
git add backend/app/core/security.py
git commit -m "Add backend core, models and migration"
git push
```

## 3. Backend services

```bash
git add backend/app/services/__init__.py
git add backend/app/services/booking.py
git add backend/app/services/email.py
git add backend/app/services/media.py
git add backend/app/services/prayer.py
git add backend/app/services/site_settings.py
git add backend/app/data/finchley_mosque_gmt.csv
git commit -m "Add booking, prayer, email and media services"
git push
```

## 4. Backend API and first-run setup

```bash
git add backend/app/api/__init__.py
git add backend/app/api/account.py
git add backend/app/api/admin.py
git add backend/app/api/auth.py
git add backend/app/api/public.py
git add backend/app/main.py
git add backend/app/setup.py
git add backend/app/seed_content.py
git commit -m "Add API routes and first-run setup"
git push
```

## 5. Backend tests

```bash
git add backend/tests/__init__.py
git add backend/tests/conftest.py
git add backend/tests/test_flows.py
git commit -m "Add backend tests"
git push
```

## 6. Frontend base

```bash
git add frontend/package.json
git add frontend/package-lock.json
git add frontend/tsconfig.json
git add frontend/vite.config.ts
git add frontend/index.html
git add frontend/public/favicon.svg
git add frontend/public/og.png
git add frontend/public/theme.js
git add frontend/src/index.css
git add frontend/src/main.tsx
git add frontend/src/lib/api.ts
git add frontend/src/lib/format.ts
git add frontend/src/lib/hooks.ts
git add frontend/src/lib/types.ts
git commit -m "Add frontend setup and theme"
git push
```

## 7. Shared components

```bash
git add frontend/src/components/Content.tsx
git add frontend/src/components/Layout.tsx
git add frontend/src/components/Pattern.tsx
git add frontend/src/components/PrayerDial.tsx
git add frontend/src/components/Slots.tsx
git add frontend/src/components/StudentForm.tsx
git add frontend/src/components/ui.tsx
git commit -m "Add shared components"
git push
```

## 8. Public pages

```bash
git add frontend/src/pages/public/Auth.tsx
git add frontend/src/pages/public/Book.tsx
git add frontend/src/pages/public/Classes.tsx
git add frontend/src/pages/public/Home.tsx
git add frontend/src/pages/public/Info.tsx
git add frontend/src/pages/public/Media.tsx
git add frontend/src/pages/public/PrayerTimes.tsx
git commit -m "Add public pages"
git push
```

## 9. Family account

```bash
git add frontend/src/pages/account/Account.tsx
git commit -m "Add family account"
git push
```

## 10. Admin panel

```bash
git add frontend/src/pages/admin/Admin.tsx
git add frontend/src/pages/admin/Content.tsx
git add frontend/src/pages/admin/Settings.tsx
git add frontend/src/pages/admin/Timetable.tsx
git add frontend/src/pages/admin/shared.tsx
git commit -m "Add admin panel"
git push
```
