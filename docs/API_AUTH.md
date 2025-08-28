# Authentication API Endpoints

This document describes the authentication endpoints added to your Go web server that integrate with Supabase authentication.

## Setup

1. Copy `.env.example` to `.env` and fill in your Supabase credentials:
   ```bash
   cp .env.example .env
   ```

2. Get your Supabase JWT secret from the Supabase dashboard:
   - Go to Project Settings > API
   - Copy the JWT Secret and add it to your `.env` file

## Available Endpoints

### Public Endpoints

#### Health Check
```
GET /health
```
Returns server status.

**Response:**
```json
{
  "status": "ok"
}
```

### Authentication Endpoints

#### Verify Token
```
POST /auth/verify
```
Verifies a Supabase JWT token and returns user information.

**Headers:**
```
Authorization: Bearer <jwt_token>
```

**Response (Valid Token):**
```json
{
  "valid": true,
  "user": {
    "id": "user_uuid",
    "email": "user@example.com",
    "role": "authenticated"
  }
}
```

**Response (Invalid Token):**
```json
{
  "valid": false,
  "error": "invalid_token",
  "message": "token is expired"
}
```

#### Get Current User (Protected)
```
GET /auth/user
```
Returns the current authenticated user's information.

**Headers:**
```
Authorization: Bearer <jwt_token>
```

**Response:**
```json
{
  "user": {
    "id": "user_uuid",
    "email": "user@example.com",
    "role": "authenticated"
  }
}
```

### Protected API Endpoints

#### Protected Example
```
GET /api/protected
```
Example protected endpoint that demonstrates authentication.

**Headers:**
```
Authorization: Bearer <jwt_token>
```

**Response:**
```json
{
  "message": "This is a protected endpoint",
  "user": {
    "id": "user_uuid",
    "email": "user@example.com"
  },
  "timestamp": null
}
```

## Usage with Frontend

### Getting the JWT Token
From your React app, you can get the current session token like this:

```javascript
import { supabase } from './lib/supabase';

const session = supabase.auth.getSession();
const token = session?.data?.session?.access_token;
```

### Making Authenticated Requests
```javascript
const response = await fetch('http://localhost:8080/api/protected', {
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  }
});

const data = await response.json();
```

## Error Responses

All authentication errors return appropriate HTTP status codes:

- `400 Bad Request` - Missing or malformed authorization header
- `401 Unauthorized` - Invalid, expired, or malformed JWT token
- `200 OK` - Successful authentication

## CORS Configuration

The server is configured to allow requests from:
- `http://localhost:3000` (Create React App)
- `http://localhost:5173` (Vite)

Add additional origins in `main.go` as needed for your deployment.

## Starting the Server

```bash
# With environment variables
go run main.go

# Or build and run
go build -o server .
./server
```

The server will start on port 8080 by default, or the port specified in the `PORT` environment variable.