# LOSTandFOUND 5.0

A web-based lost-and-found platform that helps people report missing belongings, share found items, and reconnect items with their owners.

## Live Application

- **Frontend:** https://lostandfound-kappa-eight.vercel.app/
- **Backend API:** https://lostandfound-api-118v.onrender.com

## Features

- User registration and authentication
- Editable user profiles with bios and profile photos
- Lost and found item reporting with photo uploads
- Anonymous item posting
- Item status management by owners
- Saved items
- Comments and threaded replies
- Automatic comment locking when an item is resolved
- Public community member profiles
- Private one-to-one messaging
- Item photo viewing

## Technology Stack

### Frontend
- Next.js 16
- React 19
- TypeScript
- Tailwind CSS 4

### Backend
- PHP 8.3+
- Laravel 13
- Laravel Sanctum

### Database and Storage
- PostgreSQL / Supabase
- MySQL for local development
- Supabase Storage

### Deployment
- Vercel
- Render
- Supabase

## Project Structure

```text
LOSTandFOUND_5.0/
├── frontend/    # Next.js application
└── backend/     # Laravel API
```

## Installation

### Requirements
- Node.js and npm
- PHP 8.3 or newer
- Composer
- A supported database

### Backend Setup

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate
php artisan serve
```

Configure your database and storage settings in the backend .env file before migrating.

### Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Configure the frontend API URL to point to your local Laravel server.

Open http://localhost:3000.

## Testing

Backend tests:

```bash
cd backend
php artisan test
```

Frontend production build:

```bash
cd frontend
npm run build
```

## Deployment

- Deploy the frontend using Vercel.
- Deploy the Laravel backend using Render.
- Configure the production database and storage using Supabase.
- Set production environment variables and CORS origins correctly.

## Security

- Never commit .env files or private credentials.
- Keep database passwords and storage keys secret.
- Use HTTPS in production.
- Configure production environment variables through the hosting providers.

## License

No project-specific open-source license has been specified. Contact the repository owner before reusing or redistributing this project.
