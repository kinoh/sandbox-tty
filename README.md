# Sandbox TTY

On-demand container shell access via rttys.

## Architecture

- **Manager**: API service that creates/stops containers and stores metadata (TypeScript/Express)
- **rttys**: Terminal proxy service
- **login-wrapper**: Notifies manager on login/logout events
- **Frontend**: Web UI for managing sessions

## Setup

### Build container image

```bash
docker build -t sandbox-rtty:latest -f container-image/Dockerfile .
```

### Start services

```bash
docker-compose up -d
```

### Install manager dependencies

```bash
cd manager
npm install
```

### Install frontend dependencies

```bash
cd frontend
npm install
```

## Development

### Run manager in development mode

```bash
cd manager
npm run dev
```

### Run frontend in development mode

```bash
cd frontend
npm run dev
```

Frontend will be available at http://localhost:5173

## API

### Create session

```bash
POST /sessions
Content-Type: application/json

{
  "name": "my-session"
}
```

### List sessions

```bash
GET /sessions
```

### Stop session

```bash
POST /sessions/:id/stop
```

### Login notification

```bash
POST /events/login
Content-Type: application/json

{
  "devid": "<device-id>"
}
```

### Logout notification

```bash
POST /events/logout
Content-Type: application/json

{
  "devid": "<device-id>"
}
```

## Configuration

Environment variables for manager:

- `PORT`: API port (default: 3000)
- `DB_PATH`: SQLite database path (default: ./data/sessions.db)
- `RTTYS_HOST`: rttys hostname (default: rttys)
- `RTTYS_PORT`: rttys port (default: 5912)
- `RTTYS_USER_PORT`: rttys user HTTP port for `/devs` (default: 5913)
- `RTTYS_TOKEN`: rttys shared token (default: shared-secret)
- `MANAGER_URL`: Manager URL for notifications (default: http://manager:3000)
- `CONTAINER_IMAGE`: Container image name (default: sandbox-rtty:latest)
- `CONTAINER_USER`: Container user (default: sandbox)
- `RTTYS_BASE_URL`: Base URL for absolute connect URLs (optional)

## Design

See [docs/20260117_design.md](docs/20260117_design.md) for detailed design decisions.
