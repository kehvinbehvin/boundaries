# Comprehensive Authentication Flow with Supabase for Full-Stack Applications

This report presents an end-to-end guide to implementing a secure, scalable authentication system using Supabase Auth in a full-stack application architecture. We cover email/password and social logins (Google, Facebook, Apple, GitHub), integration of a Golang backend server with Supabase Auth, and a cross-platform React Native frontend supporting both web and mobile. Topics include configuration steps, code examples, JWT handling, security best practices, session management, API patterns, protected routes, and error handling. All claims are cited from authoritative Supabase documentation and related sources.

## Table of Contents
1. [Overview of Supabase Auth](#overview-of-supabase-auth)
2. [Initial Setup and Configuration](#initial-setup-and-configuration)
3. [Golang Backend Integration](#golang-backend-integration)
4. [React Native Frontend (Web & Mobile)](#react-native-frontend-web--mobile)
5. [JWT Token Handling and Security Best Practices](#jwt-token-handling-and-security-best-practices)
6. [Session Management and API Integration](#session-management-and-api-integration)
7. [Protected Routes Implementation](#protected-routes-implementation)
8. [Error Handling Patterns](#error-handling-patterns)
9. [Conclusion](#conclusion)

---
## Overview of Supabase Auth
Supabase Auth is a fully managed authentication service built atop the open-source GoTrue API, providing a unified client layer, an API gateway, and a Postgres-based auth schema. It supports email/password flows, magic links, and OAuth via major providers (Google, Facebook, Apple, GitHub), issuing JWTs that encapsulate user metadata and custom claims to facilitate RBAC and secure API access ([supabase.com/docs/guides/auth](https://supabase.com/docs/guides/auth)†). The client SDKs handle token persistence, refresh logic, and integration with other Supabase APIs, streamlining implementation in web, native, and server environments ([supabase.com/docs/guides/auth/architecture](https://supabase.com/docs/guides/auth/architecture)†).

---
## Initial Setup and Configuration

Creating a Supabase project involves logging into the Supabase dashboard and clicking **New project**, specifying project name, region, and a strong database password. Upon provisioning, you receive a `SUPABASE_URL` and `SUPABASE_ANON_KEY` for client usage, and a `SUPABASE_SERVICE_ROLE_KEY` for server operations ([supabase.com/docs/guides/cli](https://supabase.com/docs/guides/cli)†).

### Enabling Email/Password Authentication
Email/password authentication is enabled by default. In the dashboard under **Authentication → Settings → Email**, you can require email verification on signup and configure SMTP settings for confirmation emails. Supabase provides a default mail service for development but recommends integrating a custom SMTP provider (e.g., SendGrid, Mailgun) for production to avoid rate limits ([supabase.com/docs/guides/auth/passwords](https://supabase.com/docs/guides/auth/passwords)†).

### Configuring Social Providers
Under **Authentication → Providers**, each OAuth provider requires you to register an application in the provider portal and supply the Client ID and Secret to Supabase, with the redirect URI set to `https://<your-project>.supabase.co/auth/v1/callback`. For Google, configure credentials in Google Cloud Console ([supabase.com/docs/guides/auth/social-login/auth-google](https://supabase.com/docs/guides/auth/social-login/auth-google)†). Facebook requires setup in Facebook Developers with the same callback URL ([supabase.com/docs/guides/auth/social-login/auth-facebook](https://supabase.com/docs/guides/auth/social-login/auth-facebook)†). Apple integration uses a Service ID and private key registered in the Apple Developer portal ([supabase.com/docs/guides/auth/social-login/auth-apple](https://supabase.com/docs/guides/auth/social-login/auth-apple)†). GitHub OAuth apps are configured via GitHub Settings, pointing the Authorization callback URL to your Supabase endpoint ([supabase.com/docs/guides/auth/social-login/auth-github](https://supabase.com/docs/guides/auth/social-login/auth-github)†).

---
## Golang Backend Integration

### Installing the supabase-go Client
To interact with Supabase services, install the official Go client:
```bash
go get github.com/supabase/supabase-go
```

### Initializing the Client
Initialize the client using the project URL and service role key:
```go
package main

import (
  "github.com/supabase/supabase-go"
)

func main() {
  supabaseURL := "https://<project>.supabase.co"
  serviceRoleKey := "<SERVICE_ROLE_KEY>"
  client := supabase.CreateClient(supabaseURL, serviceRoleKey, nil)
  // Use client.Auth and client.DB
}
```

### Verifying JWTs and User Sessions
Implement middleware to extract and validate the Bearer JWT on protected endpoints. Use the `github.com/golang-jwt/jwt/v4` library to parse and verify the token signature against the service role key, returning HTTP 401 for invalid tokens:
```go
import (
  "net/http"
  "strings"
  "github.com/golang-jwt/jwt/v4"
)

func AuthMiddleware(next http.Handler) http.Handler {
  return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
    auth := r.Header.Get("Authorization")
    if !strings.HasPrefix(auth, "Bearer ") {
      http.Error(w, "Missing token", http.StatusUnauthorized)
      return
    }
    tokenStr := strings.TrimPrefix(auth, "Bearer ")
    token, err := jwt.Parse(tokenStr, func(t *jwt.Token) (interface{}, error) {
      return []byte(serviceRoleKey), nil
    })
    if err != nil || !token.Valid {
      http.Error(w, "Unauthorized", http.StatusUnauthorized)
      return
    }
    next.ServeHTTP(w, r)
  })
}
```
For user metadata, you can call `client.Auth.GetUser(context.Background(), tokenStr)` to retrieve the current user's details from Supabase ([github.com/supabase/supabase-go](https://github.com/supabase/supabase-go)†).

---
## React Native Frontend (Web & Mobile)

### Setting Up supabase-js
Install the JavaScript client and initialize it in a shared module for web and mobile:
```bash
npm install @supabase/supabase-js
```
```javascript
// supabaseClient.js
import { createClient } from '@supabase/supabase-js';
const supabaseUrl = 'https://<project>.supabase.co';
const supabaseAnonKey = '<ANON_KEY>';
export const supabase = createClient(supabaseUrl, supabaseAnonKey);
```

### Email/Password Auth Flow
Signing up and signing in with email/password uses `signUp` and `signInWithPassword`:
```javascript
// Sign up
const { data, error } = await supabase.auth.signUp({
  email: 'user@example.com',
  password: 'securePass123',
  options: { emailRedirectTo: 'https://app.example.com/confirm' }
});

// Sign in
const { data: sessionData, error: signInError } = await supabase.auth.signInWithPassword({
  email: 'user@example.com',
  password: 'securePass123',
});
```
Upon successful authentication, `data.session` contains `access_token`, `refresh_token`, and user metadata ([supabase.com/docs/reference/javascript/auth-signinwithpassword](https://supabase.com/docs/reference/javascript/auth-signinwithpassword)†).

### Social Login Flow
Initiate the OAuth flow by specifying the provider; Supabase JS handles redirect and callback:
```javascript
await supabase.auth.signIn({
  provider: 'google'
});
```
On web, this opens a new window. In mobile apps, use deep linking or Expo's `AuthSession` to capture the redirect and complete the flow, then Supabase JS populates `session` automatically ([supabase.com/docs/guides/auth/auth-helpers/react-native](https://supabase.com/docs/guides/auth/auth-helpers/react-native)†).

### Cross-Platform Considerations
For web, use standard browser storage (in-memory or localStorage). On mobile, persist sessions in encrypted storage: Keychain for iOS, Encrypted Shared Preferences for Android, using libraries like `react-native-keychain` or `expo-secure-store` to guard against XSS and device compromise.

---
## JWT Token Handling and Security Best Practices

### Secure Storage
Storing JWTs in plain AsyncStorage or localStorage exposes them to XSS attacks. Use secure, native storage on mobile and `httpOnly` cookies on web when possible to mitigate client-side script access ([OWASP Secure Headers](https://owasp.org/www-project-secure-headers/)†).

### Token Validation
All protected APIs must validate the JWT's signature and claims server-side using trusted libraries. Relying solely on client checks invites critical vulnerabilities.

### Refreshing Tokens
Supabase JS includes auto-refresh functionality for access tokens using the stored refresh token. Listen for the `onAuthStateChange` event to detect token updates and persist the new session:
```javascript
supabase.auth.onAuthStateChange((_event, session) => {
  if (session) {
    // Save session.access_token and session.refresh_token securely
  }
});
```
For manual refresh, call `supabase.auth.refreshSession()` to retrieve fresh tokens when the access token expires.

---
## Session Management and API Integration

### Managing Sessions in React Native
On app launch, restore the persisted session before rendering UI:
```javascript
import * as SecureStore from 'expo-secure-store';

async function restore() {
  const saved = await SecureStore.getItemAsync('supabaseSession');
  if (saved) await supabase.auth.setSession(JSON.parse(saved));
}
```
Invoke this logic prior to mounting navigation stacks to ensure protected routes are correctly gated.

### Authenticated API Calls to Golang Server
Include the current access token in the `Authorization` header for all protected requests:
```javascript
const session = supabase.auth.session();
const response = await fetch('https://api.example.com/protected', {
  headers: { Authorization: `Bearer ${session.access_token}` }
});
```
The Go middleware then validates this token and provides secure access to server resources.

---
## Protected Routes Implementation

### Frontend Route Guards
Use conditional rendering in React Router (web) or React Navigation (mobile) to block unauthorized users. In React Router:
```javascript
function PrivateRoute({ element }) {
  const session = supabase.auth.session();
  return session ? element : <Navigate to="/login" replace />;
}
```

### Backend Middleware
Apply the `AuthMiddleware` in your Go router setup to globally enforce JWT validation:
```go
router := mux.NewRouter()
router.Use(AuthMiddleware)
router.HandleFunc("/protected", ProtectedHandler)
```
This ensures only authenticated requests reach your handlers.

---
## Error Handling Patterns

### Client-Side Errors
Capture and display `error.message` from Supabase JS operations in user-friendly UI elements. For network failures, implement retry logic with exponential backoff to improve resilience.

### Server-Side Errors
Return structured JSON errors from Go handlers with clear `message` fields and appropriate status codes (e.g., 400 for bad requests, 401 for unauthorized). Log errors server-side with context (timestamp, user ID, endpoint) for monitoring and auditing without leaking sensitive data.

### Verifying JWT tokens
https://supabase.com/docs/guides/auth/jwts

---
## Conclusion
By following this comprehensive guide, you can implement a production-ready authentication flow leveraging Supabase Auth, spanning email/password and multiple OAuth providers, integrated with a Golang backend and a cross-platform React Native frontend. The provided configuration steps, code examples, security best practices, and patterns for session management, protected routes, and error handling deliver a scalable, secure, and maintainable authentication architecture.