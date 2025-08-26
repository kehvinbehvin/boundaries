# Best Practices for Setting Up a Go Server with Docker Compose

This report provides a comprehensive, production-ready guide to containerizing Go applications with Docker Compose. It covers Dockerfile configuration, Compose orchestration, environment variable management, database integration, development versus production setups, hot-reloading, health checks, volume mounting, networking, security, build optimizations, and full working examples with code snippets.

---

## 1. Dockerfile Configuration for Go Applications

A well-structured Dockerfile is the foundation of a maintainable, optimized container image. For Go services, multi-stage builds drastically reduce final image size by separating compilation from runtime.

```dockerfile
# Stage 1: Build the Go binary
FROM golang:1.21-alpine AS builder
WORKDIR /app
# Cache dependencies
COPY go.mod go.sum ./
RUN go mod download
# Copy source code
COPY . .
# Build statically linked binary with optimizations
RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
    go build -trimpath -ldflags="-s -w" -o server ./cmd/main.go

# Stage 2: Create minimal runtime image
FROM scratch
# Copy CA certificates for HTTPS (if needed)
COPY --from=builder /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/
COPY --from=builder /app/server /server
EXPOSE 8080
ENTRYPOINT ["/server"]
```

This approach leverages Alpine's small footprint for compilation and the scratch base for the leanest runtime. Disabling CGO and stripping symbol tables (`-s -w`) reduces binary size and attack surface.

---

## 2. Docker Compose Configuration for Go Services

Docker Compose simplifies orchestrating multi-container applications by defining services, networks, and volumes in a single YAML file. A typical `docker-compose.yml` for a Go service with a database looks like:

```yaml
version: "3.9"
services:
  app:
    build:
      context: .
      dockerfile: Dockerfile
    image: myorg/go-server:latest
    ports:
      - "8080:8080"
    env_file:
      - .env
    depends_on:
      db:
        condition: service_healthy

  db:
    image: postgres:15-alpine
    environment:
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASS}
      POSTGRES_DB: ${DB_NAME}
    volumes:
      - db-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USER}"]
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  db-data:
```

This file builds the Go application, injects environment variables from `.env`, and waits for the database's healthcheck before starting the app.

---

## 3. Environment Variable Management

Managing configurations through environment variables ensures twelve-factor compliance. Use an `.env` file to centralize defaults:

```dotenv
# .env
DB_USER=appuser
DB_PASS=secretpass
DB_NAME=appdb
GO_ENV=production
```

Referencing `env_file` in Compose imports these variables at runtime. For sensitive data, consider Docker Secrets or external vaults in production to avoid plaintext files.

---

## 4. Database Integration (PostgreSQL, MySQL)

Docker Compose seamlessly integrates databases:

**PostgreSQL**  
```yaml
db:
  image: postgres:15-alpine
  environment:
    POSTGRES_USER: ${DB_USER}
    POSTGRES_PASSWORD: ${DB_PASS}
    POSTGRES_DB: ${DB_NAME}
  volumes:
    - db-data:/var/lib/postgresql/data
  healthcheck:
    test: ["CMD-SHELL", "pg_isready -U ${DB_USER}"]
    interval: 10s
    timeout: 5s
    retries: 5
```

**MySQL**  
```yaml
mysql:
  image: mysql:8.0
  environment:
    MYSQL_USER: ${DB_USER}
    MYSQL_PASSWORD: ${DB_PASS}
    MYSQL_DATABASE: ${DB_NAME}
    MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASS}
  volumes:
    - mysql-data:/var/lib/mysql
  healthcheck:
    test: ["CMD", "mysqladmin" ,"ping","-h","localhost"]
    interval: 10s
    timeout: 5s
    retries: 5
```

Volume mounts ensure data persistence, while built-in healthchecks prevent race conditions during startup.

---

## 5. Development vs Production Configurations

Separate development and production concerns using Compose overrides to tailor settings without duplicating the entire file.

- **docker-compose.yml**: Shared baseline.  
- **docker-compose.override.yml**: Development adjustments.  
- **docker-compose.prod.yml**: Production tuning.

Example `docker-compose.override.yml`:

```yaml
services:
  app:
    volumes:
      - .:/app:ro
    command: air -c .air.toml
    environment:
      - GO_ENV=development
```

For production, disable rebuilds and mounts, and use Compose's deployment settings:

```yaml
services:
  app:
    image: myorg/go-server:latest
    deploy:
      replicas: 3
      resources:
        limits:
          cpus: "0.5"
          memory: "512M"
```

This structure keeps development flexible while hardening production deployments.

---

## 6. Hot Reload / Live Reload Setup for Development

To accelerate feedback loops, integrate a live-reload tool like Air, which watches file changes and rebuilds the binary automatically.

**Install Air**  
```bash
go install github.com/cosmtrek/air@latest
```

**.air.toml**  
```toml
root = "."
tmp_dir = "tmp"
[build]
  cmd = "go build -o tmp/main ./cmd"
  include_ext = ["go","tpl","tmpl","html"]
[log]
  time = true
```

**docker-compose.override.yml** mounts source and overrides the command:

```yaml
services:
  app:
    build: { context: ., target: builder }
    volumes:
      - .:/app
      - /app/tmp
    command: air
    environment:
      - GO_ENV=development
```

Live reload dramatically reduces restart latency by rebuilding and restarting only the modified code.

---

## 7. Health Checks and Monitoring

Production services demand observability. Define container-level healthchecks:

```yaml
services:
  app:
    healthcheck:
      test: ["CMD-SHELL", "curl -f http://localhost:8080/health || exit 1"]
      interval: 30s
      timeout: 5s
      retries: 3
```

Instrument the Go server with Prometheus metrics:

```go
import "github.com/prometheus/client_golang/prometheus/promhttp"

http.Handle("/metrics", promhttp.Handler())
```

Run a Prometheus container:

```yaml
prometheus:
  image: prom/prometheus:latest
  volumes:
    - ./prometheus.yml:/etc/prometheus/prometheus.yml:ro
  ports:
    - "9090:9090"
```

This stack enables automated health validation and time-series monitoring.

---

## 8. Volume Mounting for Development

Bind-mounting your project directory into the container ensures code edits are instantly reflected without rebuilding the image:

```yaml
services:
  app:
    volumes:
      - .:/app
      - /app/tmp
```

This approach, paired with hot-reload tools, streamlines iterative development.

---

## 9. Networking Between Services

By default, Compose creates a dedicated network for a project, enabling service discovery via DNS. For explicit custom networks:

```yaml
networks:
  appnet:
    driver: bridge

services:
  app:
    networks:
      - appnet
  db:
    networks:
      - appnet
```

Inter-service calls use the service name, e.g., `postgres://appuser:secret@db:5432/appdb`.

---

## 10. Security Best Practices

- **Run as Non-Root**: Create a user in the Dockerfile to avoid running processes as root.
  ```dockerfile
  FROM scratch
  # ...
  USER 1001
  ```
- **Minimal Base**: Use `scratch` or distroless images to reduce the attack surface.
- **Read-Only Filesystem**: Mount the filesystem as read-only and use tmpfs for writable paths.
  ```yaml
  services:
    app:
      read_only: true
      tmpfs: /tmp
  ```
- **Capability Dropping**: Restrict Linux capabilities to the minimum required.
  ```yaml
  security_opt:
    - no-new-privileges:true
  cap_drop:
    - ALL
  cap_add:
    - NET_BIND_SERVICE
  ```
- **Image Scanning**: Integrate vulnerability scanners like Trivy into CI pipelines to detect known CVEs.

Combining these practices helps harden containers against privilege escalations and exploits.

---

## 11. Build Optimization Techniques

- **Layer Caching**: Order Dockerfile instructions to maximize cache reuse by copying dependency files before source code.
- **BuildKit**: Enable BuildKit for faster, parallel builds and cache exports:  
  ```bash
  DOCKER_BUILDKIT=1 docker build .
  ```
- **Multi-Stage Layers**: Reuse a single builder stage for testing, linting, and building.
- **Compressed Images**: Post-process images with tools like `docker-slim` to remove unneeded files.
- **Context Pruning**: Use a `.dockerignore` file to exclude unnecessary files from the build context.

Collectively, these techniques reduce build times and image sizes, boosting deployment efficiency and consistency.

---

## 12. Complete Working Examples

### Directory Structure

```
.
├── cmd
│   └── main.go
├── Dockerfile
├── docker-compose.yml
├── docker-compose.override.yml
├── .env
├── .air.toml
└── prometheus.yml
```

### cmd/main.go

```go
package main

import (
  "database/sql"
  "fmt"
  "log"
  "net/http"
  "os"

  _ "github.com/lib/pq"
  "github.com/prometheus/client_golang/prometheus/promhttp"
)

func main() {
  dsn := fmt.Sprintf(
    "postgres://%s:%s@%s:5432/%s?sslmode=disable",
    os.Getenv("DB_USER"), os.Getenv("DB_PASS"),
    "db", os.Getenv("DB_NAME"),
  )
  db, err := sql.Open("postgres", dsn)
  if err != nil {
    log.Fatal(err)
  }
  defer db.Close()

  http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
    if err := db.Ping(); err != nil {
      w.WriteHeader(500)
      w.Write([]byte("unhealthy"))
      return
    }
    w.Write([]byte("ok"))
  })
  http.Handle("/metrics", promhttp.Handler())
  log.Println("Listening on :8080")
  log.Fatal(http.ListenAndServe(":8080", nil))
}
```

### Dockerfile

*(As in Section 1)*

### docker-compose.yml

*(As in Section 2)*

### docker-compose.override.yml

*(As in Section 6)*

### prometheus.yml

```yaml
global:
  scrape_interval: 15s
scrape_configs:
  - job_name: 'go-app'
    static_configs:
      - targets: ['app:8080']
```

---

This report equips you with a production-grade blueprint for containerizing Go servers with Docker Compose. By adhering to these best practices—multi-stage builds, environment management, healthchecks, security hardening, and optimized pipelines—you can build scalable, secure, and maintainable Go applications.