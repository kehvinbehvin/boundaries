# Idiomatic HTTP API Requests in Go

## Overview

This guide covers the idiomatic way to make HTTP/HTTPS API requests from a Go server, including best practices, common patterns, and optimization techniques.

## Using Go's Standard Library (`net/http`)

The `net/http` package is the foundation for all HTTP requests in Go. It's lightweight, stable, and provides complete control over HTTP communications.

### Basic GET Request

```go
package main

import (
    "encoding/json"
    "fmt"
    "io"
    "net/http"
    "time"
)

type User struct {
    ID   int    `json:"id"`
    Name string `json:"name"`
}

func main() {
    // Create a custom client with timeout
    client := &http.Client{
        Timeout: 30 * time.Second,
    }

    req, err := http.NewRequest("GET", "https://jsonplaceholder.typicode.com/users/1", nil)
    if err != nil {
        fmt.Printf("Error creating request: %v\n", err)
        return
    }

    // Add headers
    req.Header.Set("User-Agent", "MyApp/1.0")
    req.Header.Set("Accept", "application/json")

    resp, err := client.Do(req)
    if err != nil {
        fmt.Printf("Error sending request: %v\n", err)
        return
    }
    defer resp.Body.Close()

    if resp.StatusCode != http.StatusOK {
        fmt.Printf("Unexpected status code: %d\n", resp.StatusCode)
        return
    }

    body, err := io.ReadAll(resp.Body)
    if err != nil {
        fmt.Printf("Error reading response: %v\n", err)
        return
    }

    var user User
    if err := json.Unmarshal(body, &user); err != nil {
        fmt.Printf("Error unmarshaling JSON: %v\n", err)
        return
    }

    fmt.Printf("User: %+v\n", user)
}
```

### POST Request with JSON Body

```go
func createUser(client *http.Client, user User) error {
    jsonData, err := json.Marshal(user)
    if err != nil {
        return fmt.Errorf("failed to marshal user: %w", err)
    }

    req, err := http.NewRequest("POST", "https://api.example.com/users", bytes.NewBuffer(jsonData))
    if err != nil {
        return fmt.Errorf("failed to create request: %w", err)
    }

    req.Header.Set("Content-Type", "application/json")
    req.Header.Set("Accept", "application/json")

    resp, err := client.Do(req)
    if err != nil {
        return fmt.Errorf("failed to send request: %w", err)
    }
    defer resp.Body.Close()

    if resp.StatusCode != http.StatusCreated {
        body, _ := io.ReadAll(resp.Body)
        return fmt.Errorf("unexpected status %d: %s", resp.StatusCode, string(body))
    }

    return nil
}
```

## Best Practices

### 1. Configure Timeouts Properly

**Critical**: Always set timeouts to prevent hanging requests and resource exhaustion.

```go
client := &http.Client{
    Timeout: 30 * time.Second,
    Transport: &http.Transport{
        DialTimeout:           10 * time.Second,
        TLSHandshakeTimeout:   10 * time.Second,
        ResponseHeaderTimeout: 10 * time.Second,
        ExpectContinueTimeout: 1 * time.Second,
        IdleConnTimeout:       90 * time.Second,
        MaxIdleConns:          100,
        MaxIdleConnsPerHost:   10,
    },
}
```

### 2. Connection Pooling Configuration

Optimize connection reuse for better performance:

```go
transport := &http.Transport{
    MaxIdleConns:        100,              // Total idle connections
    MaxIdleConnsPerHost: 10,               // Per-host idle connections
    IdleConnTimeout:     90 * time.Second, // How long to keep idle connections
    DisableKeepAlives:   false,            // Enable keep-alive
}

client := &http.Client{
    Transport: transport,
    Timeout:   30 * time.Second,
}
```

### 3. Context-Based Cancellation

Use context for request cancellation and timeouts:

```go
func makeRequestWithContext(ctx context.Context, url string) (*User, error) {
    req, err := http.NewRequestWithContext(ctx, "GET", url, nil)
    if err != nil {
        return nil, fmt.Errorf("failed to create request: %w", err)
    }

    client := &http.Client{Timeout: 30 * time.Second}
    resp, err := client.Do(req)
    if err != nil {
        return nil, fmt.Errorf("failed to send request: %w", err)
    }
    defer resp.Body.Close()

    var user User
    if err := json.NewDecoder(resp.Body).Decode(&user); err != nil {
        return nil, fmt.Errorf("failed to decode response: %w", err)
    }

    return &user, nil
}

// Usage
ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
defer cancel()

user, err := makeRequestWithContext(ctx, "https://api.example.com/users/1")
```

### 4. Proper Error Handling

```go
func handleHTTPError(resp *http.Response) error {
    if resp.StatusCode >= 200 && resp.StatusCode < 300 {
        return nil
    }

    body, _ := io.ReadAll(resp.Body)
    
    switch resp.StatusCode {
    case http.StatusNotFound:
        return fmt.Errorf("resource not found")
    case http.StatusUnauthorized:
        return fmt.Errorf("unauthorized: %s", string(body))
    case http.StatusTooManyRequests:
        return fmt.Errorf("rate limited: %s", string(body))
    case http.StatusInternalServerError:
        return fmt.Errorf("server error: %s", string(body))
    default:
        return fmt.Errorf("HTTP %d: %s", resp.StatusCode, string(body))
    }
}
```

## Advanced Patterns

### HTTP Client Wrapper/Service

```go
type HTTPClient struct {
    client  *http.Client
    baseURL string
    headers map[string]string
}

func NewHTTPClient(baseURL string) *HTTPClient {
    return &HTTPClient{
        client: &http.Client{
            Timeout: 30 * time.Second,
            Transport: &http.Transport{
                MaxIdleConns:        100,
                MaxIdleConnsPerHost: 10,
                IdleConnTimeout:     90 * time.Second,
            },
        },
        baseURL: baseURL,
        headers: make(map[string]string),
    }
}

func (c *HTTPClient) SetHeader(key, value string) {
    c.headers[key] = value
}

func (c *HTTPClient) Get(ctx context.Context, path string, result interface{}) error {
    url := c.baseURL + path
    
    req, err := http.NewRequestWithContext(ctx, "GET", url, nil)
    if err != nil {
        return fmt.Errorf("failed to create request: %w", err)
    }

    // Add common headers
    for key, value := range c.headers {
        req.Header.Set(key, value)
    }

    resp, err := c.client.Do(req)
    if err != nil {
        return fmt.Errorf("failed to send request: %w", err)
    }
    defer resp.Body.Close()

    if err := handleHTTPError(resp); err != nil {
        return err
    }

    if err := json.NewDecoder(resp.Body).Decode(result); err != nil {
        return fmt.Errorf("failed to decode response: %w", err)
    }

    return nil
}
```

### Retry Logic with Exponential Backoff

```go
func makeRequestWithRetry(ctx context.Context, client *http.Client, req *http.Request, maxRetries int) (*http.Response, error) {
    var resp *http.Response
    var err error

    for attempt := 0; attempt <= maxRetries; attempt++ {
        // Clone request for retry
        reqClone := req.Clone(ctx)
        
        resp, err = client.Do(reqClone)
        if err == nil && resp.StatusCode < 500 {
            return resp, nil
        }

        if resp != nil {
            resp.Body.Close()
        }

        if attempt == maxRetries {
            break
        }

        // Exponential backoff
        backoff := time.Duration(attempt*attempt) * time.Second
        select {
        case <-ctx.Done():
            return nil, ctx.Err()
        case <-time.After(backoff):
            continue
        }
    }

    return resp, err
}
```

## When to Use Third-Party Libraries

While `net/http` is powerful, consider third-party libraries for:

### Popular HTTP Libraries

1. **Resty** - For cleaner API and built-in features
2. **Req** - Modern, feature-rich HTTP client
3. **Gentleman** - Plugin-based HTTP client

### Example with Resty

```go
import "github.com/go-resty/resty/v2"

client := resty.New().
    SetTimeout(30 * time.Second).
    SetRetryCount(3).
    SetRetryWaitTime(1 * time.Second)

var user User
resp, err := client.R().
    SetHeader("Accept", "application/json").
    SetResult(&user).
    Get("https://api.example.com/users/1")
```

## Security Considerations

### 1. TLS Configuration

```go
transport := &http.Transport{
    TLSClientConfig: &tls.Config{
        MinVersion: tls.VersionTLS12,
        // InsecureSkipVerify: false, // Never set to true in production
    },
}
```

### 2. Header Security

```go
// Always set User-Agent
req.Header.Set("User-Agent", "YourApp/1.0")

// For APIs requiring authentication
req.Header.Set("Authorization", "Bearer "+token)

// Content type for POST/PUT requests
req.Header.Set("Content-Type", "application/json")
```

### 3. Avoid Logging Sensitive Data

```go
// Don't log full request/response bodies that might contain secrets
log.Printf("Making request to %s", req.URL.Path) // Not req.URL.String()
```

## Performance Optimization

### 1. Connection Reuse

- Use a single `http.Client` instance across your application
- Configure appropriate `MaxIdleConns` and `MaxIdleConnsPerHost`
- Set reasonable `IdleConnTimeout`

### 2. Request Pooling

```go
// Use sync.Pool for request objects if making many requests
var reqPool = sync.Pool{
    New: func() interface{} {
        return &http.Request{}
    },
}
```

### 3. Response Body Handling

```go
// Always close response bodies
defer resp.Body.Close()

// For large responses, consider streaming
decoder := json.NewDecoder(resp.Body)
```

## Common Anti-Patterns to Avoid

1. **Not setting timeouts** - Can cause goroutine leaks
2. **Creating new clients for each request** - Prevents connection reuse
3. **Not handling response status codes** - Missing error conditions  
4. **Forgetting to close response bodies** - Memory leaks
5. **Using default transport in production** - Suboptimal connection pooling
6. **Not using context for cancellation** - No way to cancel long-running requests

## Conclusion

The idiomatic way to make HTTP requests in Go involves:

1. Using `net/http` with properly configured clients
2. Setting appropriate timeouts and connection limits
3. Using context for cancellation and deadlines
4. Implementing proper error handling
5. Following security best practices
6. Considering third-party libraries for complex scenarios

The standard library provides excellent foundation, but production applications benefit from thoughtful configuration and patterns that handle real-world scenarios like retries, timeouts, and connection management.