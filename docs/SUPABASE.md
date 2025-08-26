# Go + PostgreSQL + Supabase Integration Guide

This guide provides comprehensive information on integrating Go applications with PostgreSQL databases, specifically focusing on Supabase integration patterns and best practices.

## Popular ORM Options for Go

### GORM
**Best for**: Rapid development and simple modeling with integrated migrations

**Pros**:
- User-friendly API that reduces boilerplate code
- Built-in migrations, hooks, and associations
- Auto-migration features
- Supports multiple databases (MySQL, PostgreSQL, SQLite, etc.)

**Cons**:
- Reflection-based approach with higher CPU and memory usage
- Potential for complex debugging when generated SQL diverges from expectations
- Less ideal for performance-critical applications

```go
// Example GORM usage
db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
if err != nil {
    panic("failed to connect database")
}

// Auto-migrate schemas
db.AutoMigrate(&User{}, &Post{})

// Create
user := User{Name: "John", Email: "john@example.com"}
db.Create(&user)

// Query with preloading
var users []User
db.Preload("Posts").Find(&users)
```

### sqlx
**Best for**: Performance-critical applications requiring direct SQL control

**Pros**:
- Thin abstraction with minimal overhead
- Named parameter support and struct scanning
- Maximum performance with SQL as first-class citizen
- Helper methods like Get/Select

**Cons**:
- No compile-time query validation
- Manual handling of complex relationships
- Requires additional tooling for migrations

```go
// Example sqlx usage
db, err := sqlx.Connect("postgres", connStr)
if err != nil {
    log.Fatal(err)
}

type User struct {
    ID    int    `db:"id"`
    Name  string `db:"name"`
    Email string `db:"email"`
}

// Named query
user := User{}
err = db.Get(&user, "SELECT * FROM users WHERE email=$1", "john@example.com")

// Struct insertion
_, err = db.NamedExec("INSERT INTO users (name, email) VALUES (:name, :email)", user)
```

### Ent
**Best for**: Complex domain models requiring strong type guarantees

**Pros**:
- High type safety with compile-time error detection
- Code-first, graph-based API
- Expressive DSL for complex schemas
- Built-in code generation and introspection

**Cons**:
- Longer compile times due to extensive code generation
- More opinionated design
- Can be heavy for simple services

```go
// Example Ent schema definition
package schema

import (
    "entgo.io/ent"
    "entgo.io/ent/schema/field"
    "entgo.io/ent/schema/edge"
)

type User struct {
    ent.Schema
}

func (User) Fields() []ent.Field {
    return []ent.Field{
        field.String("name").NotEmpty(),
        field.String("email").Unique(),
    }
}

func (User) Edges() []ent.Edge {
    return []ent.Edge{
        edge.To("posts", Post.Type),
    }
}
```

### sqlc
**Best for**: Teams with strong SQL expertise seeking minimal runtime overhead

**Pros**:
- Compile-time SQL validation
- Zero runtime reflection - optimized for efficiency
- Performance competitive with sqlx
- Type-safe generated code from raw SQL

**Cons**:
- Requires maintaining SQL files and configuration
- Less flexible for dynamic query construction
- Initial setup overhead

```sql
-- queries.sql
-- name: GetUser :one
SELECT * FROM users WHERE id = $1 LIMIT 1;

-- name: CreateUser :one
INSERT INTO users (name, email) VALUES ($1, $2) RETURNING *;
```

## Database Connection Management Best Practices

### Connection Pool Configuration

```go
package main

import (
    "database/sql"
    "time"
    _ "github.com/lib/pq"
)

func initDB(connStr string) (*sql.DB, error) {
    db, err := sql.Open("postgres", connStr)
    if err != nil {
        return nil, err
    }
    
    // Connection pool settings
    db.SetMaxOpenConns(25)                 // Maximum open connections
    db.SetMaxIdleConns(5)                  // Maximum idle connections
    db.SetConnMaxLifetime(5 * time.Minute) // Maximum connection lifetime
    db.SetConnMaxIdleTime(2 * time.Minute) // Maximum idle time
    
    return db, nil
}
```

### Context Usage

```go
ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
defer cancel()

var user User
err := db.QueryRowContext(ctx, "SELECT * FROM users WHERE id=$1", userID).Scan(&user.ID, &user.Name)
```

## Supabase Connection Patterns

### Direct Connection
For long-running servers, use the IPv6-based DSN:

```go
import (
    "github.com/jackc/pgx/v5/pgxpool"
)

func connectToSupabase() (*pgxpool.Pool, error) {
    connStr := "postgresql://postgres:your_password@db.your_project.supabase.co:5432/postgres"
    
    config, err := pgxpool.ParseConfig(connStr)
    if err != nil {
        return nil, err
    }
    
    // Configure connection pool
    config.MaxConns = 10
    config.MinConns = 2
    config.MaxConnLifetime = time.Hour
    config.MaxConnIdleTime = time.Minute * 30
    
    pool, err := pgxpool.NewWithConfig(context.Background(), config)
    if err != nil {
        return nil, err
    }
    
    return pool, nil
}
```

### Supavisor Session Pooler
For IPv4 environments:

```go
func connectWithSessionPooler() (*pgxpool.Pool, error) {
    connStr := "postgresql://postgres:password@aws-0-us-east-1.pooler.supabase.com:6543/postgres"
    
    config, err := pgxpool.ParseConfig(connStr)
    if err != nil {
        return nil, err
    }
    
    pool, err := pgxpool.NewWithConfig(context.Background(), config)
    return pool, err
}
```

### Supavisor Transaction Pooler
For serverless/edge cases (disable prepared statements):

```go
func connectWithTransactionPooler() (*pgxpool.Pool, error) {
    connStr := "postgresql://postgres:password@aws-0-us-east-1.pooler.supabase.com:6543/postgres?pgbouncer=true"
    
    config, err := pgxpool.ParseConfig(connStr)
    if err != nil {
        return nil, err
    }
    
    // Disable prepared statements for transaction pooler
    config.ConnConfig.PreferSimpleProtocol = true
    
    pool, err := pgxpool.NewWithConfig(context.Background(), config)
    return pool, err
}
```

## Authentication with Supabase

### Using supabase-go Client

```go
import "github.com/supabase-community/supabase-go"

func initSupabaseAuth() *supabase.Client {
    url := "https://your_project.supabase.co"
    anonKey := "your_anon_key"
    
    client, err := supabase.NewClient(url, anonKey, &supabase.ClientOptions{})
    if err != nil {
        log.Fatal(err)
    }
    
    return client
}

// Sign up new user
func signUp(client *supabase.Client, email, password string) error {
    ctx := context.Background()
    user, err := client.Auth.SignUp(ctx, supabase.UserCredentials{
        Email:    email,
        Password: password,
    })
    if err != nil {
        return err
    }
    
    log.Printf("User created: %s", user.Email)
    return nil
}

// Sign in existing user
func signIn(client *supabase.Client, email, password string) (*supabase.AuthenticatedDetails, error) {
    ctx := context.Background()
    resp, err := client.Auth.SignInWithEmailPassword(ctx, supabase.UserCredentials{
        Email:    email,
        Password: password,
    })
    if err != nil {
        return nil, err
    }
    
    return resp, nil
}
```

### JWT Token Handling

```go
func authenticatedRequest(client *supabase.Client, token string) error {
    // Set JWT token for authenticated requests
    client.Auth.SetSession(&supabase.Session{
        AccessToken: token,
    })
    
    // Make authenticated PostgREST request
    var users []map[string]interface{}
    err := client.DB.From("users").Select("*").Execute(&users)
    return err
}
```

## Migration Strategies

### Using golang-migrate

```go
import (
    "github.com/golang-migrate/migrate/v4"
    "github.com/golang-migrate/migrate/v4/database/postgres"
    _ "github.com/golang-migrate/migrate/v4/source/file"
)

func runMigrations(db *sql.DB) error {
    driver, err := postgres.WithInstance(db, &postgres.Config{})
    if err != nil {
        return err
    }
    
    m, err := migrate.NewWithDatabaseInstance(
        "file://migrations",
        "postgres", driver)
    if err != nil {
        return err
    }
    
    if err := m.Up(); err != nil && err != migrate.ErrNoChange {
        return err
    }
    
    return nil
}
```

### Migration Files Structure
```
migrations/
├── 001_initial_schema.up.sql
├── 001_initial_schema.down.sql
├── 002_add_users_table.up.sql
└── 002_add_users_table.down.sql
```

### Example Migration File
```sql
-- 001_initial_schema.up.sql
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
```

### Using Atlas for Schema Management

```go
import "ariga.io/atlas/sql/migrate"

func planMigration() error {
    // Define desired schema
    desired := `
    CREATE TABLE users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL
    );
    `
    
    // Generate migration plan
    plan, err := migrate.PlanSchema(ctx, "postgres://...", desired)
    if err != nil {
        return err
    }
    
    // Apply migration
    return migrate.ApplyChanges(ctx, plan)
}
```

## Error Handling Patterns

```go
import (
    "errors"
    "database/sql"
    "github.com/lib/pq"
)

func handleDBErrors(err error) error {
    if err == nil {
        return nil
    }
    
    // Handle no rows found
    if errors.Is(err, sql.ErrNoRows) {
        return fmt.Errorf("record not found")
    }
    
    // Handle PostgreSQL specific errors
    var pqErr *pq.Error
    if errors.As(err, &pqErr) {
        switch pqErr.Code {
        case "23505": // unique_violation
            return fmt.Errorf("duplicate entry: %s", pqErr.Detail)
        case "23503": // foreign_key_violation
            return fmt.Errorf("foreign key constraint violation: %s", pqErr.Detail)
        case "23514": // check_violation
            return fmt.Errorf("check constraint violation: %s", pqErr.Detail)
        }
    }
    
    // Handle context timeouts
    if errors.Is(err, context.DeadlineExceeded) {
        return fmt.Errorf("database operation timed out")
    }
    
    return err
}

// Repository pattern with error handling
type UserRepository struct {
    db *pgxpool.Pool
}

func (r *UserRepository) GetByID(ctx context.Context, id int) (*User, error) {
    var user User
    query := "SELECT id, name, email FROM users WHERE id = $1"
    
    err := r.db.QueryRow(ctx, query, id).Scan(&user.ID, &user.Name, &user.Email)
    if err != nil {
        return nil, handleDBErrors(err)
    }
    
    return &user, nil
}
```

## Testing Strategies

### Unit Tests with sqlmock

```go
import (
    "testing"
    "github.com/DATA-DOG/go-sqlmock"
    "github.com/stretchr/testify/assert"
)

func TestGetUser(t *testing.T) {
    db, mock, err := sqlmock.New()
    assert.NoError(t, err)
    defer db.Close()
    
    // Set expectations
    rows := sqlmock.NewRows([]string{"id", "name", "email"}).
        AddRow(1, "John Doe", "john@example.com")
    
    mock.ExpectQuery("SELECT (.+) FROM users WHERE id = ?").
        WithArgs(1).
        WillReturnRows(rows)
    
    // Test the function
    repo := &UserRepository{db: db}
    user, err := repo.GetByID(context.Background(), 1)
    
    assert.NoError(t, err)
    assert.Equal(t, "John Doe", user.Name)
    assert.NoError(t, mock.ExpectationsWereMet())
}
```

### Integration Tests with Testcontainers

```go
import (
    "testing"
    "github.com/testcontainers/testcontainers-go"
    "github.com/testcontainers/testcontainers-go/wait"
)

func setupTestDB(t *testing.T) *pgxpool.Pool {
    ctx := context.Background()
    
    // Start PostgreSQL container
    req := testcontainers.ContainerRequest{
        Image:        "postgres:15",
        ExposedPorts: []string{"5432/tcp"},
        Env: map[string]string{
            "POSTGRES_PASSWORD": "testpass",
            "POSTGRES_DB":       "testdb",
        },
        WaitingFor: wait.ForLog("database system is ready to accept connections"),
    }
    
    container, err := testcontainers.GenericContainer(ctx, testcontainers.GenericContainerRequest{
        ContainerRequest: req,
        Started:          true,
    })
    require.NoError(t, err)
    
    // Get connection string
    host, _ := container.Host(ctx)
    port, _ := container.MappedPort(ctx, "5432")
    connStr := fmt.Sprintf("postgres://postgres:testpass@%s:%s/testdb?sslmode=disable", host, port.Port())
    
    // Connect to database
    pool, err := pgxpool.New(ctx, connStr)
    require.NoError(t, err)
    
    // Run migrations
    runMigrations(pool)
    
    t.Cleanup(func() {
        pool.Close()
        container.Terminate(ctx)
    })
    
    return pool
}

func TestUserRepository_Integration(t *testing.T) {
    pool := setupTestDB(t)
    repo := &UserRepository{db: pool}
    
    // Test creating and retrieving user
    user := &User{Name: "Test User", Email: "test@example.com"}
    createdUser, err := repo.Create(context.Background(), user)
    require.NoError(t, err)
    
    retrievedUser, err := repo.GetByID(context.Background(), createdUser.ID)
    require.NoError(t, err)
    assert.Equal(t, user.Name, retrievedUser.Name)
}
```

## Project Structure Recommendations

```
project/
├── cmd/
│   └── server/
│       └── main.go              # Application entrypoint
├── internal/
│   ├── config/
│   │   └── config.go           # Configuration management
│   ├── db/
│   │   ├── connection.go       # Database connection setup
│   │   └── migrations.go       # Migration runner
│   ├── models/                 # Data models/entities
│   │   ├── user.go
│   │   └── post.go
│   ├── repository/             # Data access layer
│   │   ├── interfaces.go       # Repository interfaces
│   │   ├── user_repo.go
│   │   └── post_repo.go
│   ├── service/                # Business logic layer
│   │   ├── user_service.go
│   │   └── post_service.go
│   └── handlers/               # HTTP handlers
│       ├── user_handler.go
│       └── post_handler.go
├── pkg/
│   └── supabase/              # Supabase client wrappers
│       ├── auth.go
│       └── client.go
├── migrations/                 # Database migrations
│   ├── 001_initial.up.sql
│   └── 001_initial.down.sql
├── test/                      # Integration test helpers
│   ├── fixtures/
│   └── testdb.go
├── go.mod
└── go.sum
```

## Performance Optimization Tips

### Connection Pool Tuning
- Set appropriate `MaxOpenConns` based on your database's connection limit
- Keep `MaxIdleConns` reasonable to balance resource usage and connection overhead
- Use connection lifetime limits to prevent stale connections

### Query Optimization
```go
// Use prepared statements for frequently executed queries
stmt, err := db.Prepare("SELECT * FROM users WHERE email = $1")
defer stmt.Close()

// Batch operations when possible
tx, err := db.Begin()
for _, user := range users {
    _, err = tx.Exec("INSERT INTO users (name, email) VALUES ($1, $2)", user.Name, user.Email)
}
tx.Commit()

// Use LIMIT and OFFSET for pagination
query := "SELECT * FROM users ORDER BY id LIMIT $1 OFFSET $2"
rows, err := db.Query(query, limit, offset)
```

### Avoid N+1 Queries
```go
// Bad: N+1 query pattern
func GetUsersWithPosts(db *sql.DB) ([]User, error) {
    users, _ := getAllUsers(db)
    for i, user := range users {
        posts, _ := getPostsByUserID(db, user.ID) // N queries
        users[i].Posts = posts
    }
    return users, nil
}

// Good: Single join query
func GetUsersWithPosts(db *sql.DB) ([]User, error) {
    query := `
        SELECT u.id, u.name, u.email, p.id, p.title, p.content
        FROM users u
        LEFT JOIN posts p ON u.id = p.user_id
        ORDER BY u.id
    `
    // Process results and build user-post relationships
}
```

## Security Best Practices

### Row Level Security (RLS) with Supabase
```sql
-- Enable RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Create policy for users to only see their own data
CREATE POLICY "Users can view own data" ON users
    FOR SELECT USING (auth.uid() = id);

-- Create policy for authenticated users to insert
CREATE POLICY "Users can insert own data" ON users
    FOR INSERT WITH CHECK (auth.uid() = id);
```

### Environment Configuration
```go
type Config struct {
    DatabaseURL     string `env:"DATABASE_URL,required"`
    SupabaseURL     string `env:"SUPABASE_URL,required"`
    SupabaseKey     string `env:"SUPABASE_ANON_KEY,required"`
    SupabaseSecret  string `env:"SUPABASE_SERVICE_KEY,required"`
}

// Never log sensitive connection strings
func (c *Config) SafeString() string {
    return fmt.Sprintf("Database connected: %v, Supabase configured: %v",
        c.DatabaseURL != "", c.SupabaseURL != "")
}
```

This guide provides a comprehensive foundation for integrating Go applications with PostgreSQL and Supabase. Choose the patterns and tools that best fit your specific use case and performance requirements.