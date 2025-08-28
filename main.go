package main

import (
	"log"

	"teaching.assistant/kevin/internal/auth"
	"teaching.assistant/kevin/internal/config"
	"teaching.assistant/kevin/internal/handlers"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

func main() {
	// Load configuration
	cfg, err := config.LoadConfig()
	if err != nil {
		log.Fatalf("Failed to load config: %v", err)
	}

	// Set Gin mode
	gin.SetMode(cfg.GinMode)

	// Initialize middleware
	authMiddleware := auth.NewAuthMiddleware(cfg.SupabaseJWTSecret)
	authHandler := handlers.NewAuthHandler(authMiddleware)

	// Initialize router
	router := gin.Default()

	// Configure CORS for frontend integration
	corsConfig := cors.DefaultConfig()
	corsConfig.AllowOrigins = []string{"http://localhost:3000", "http://localhost:5173"} // Common React dev servers
	corsConfig.AllowHeaders = []string{"Origin", "Content-Length", "Content-Type", "Authorization"}
	corsConfig.AllowMethods = []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"}
	router.Use(cors.New(corsConfig))

	// Public routes
	router.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{"status": "ok"})
	})

	// Auth routes
	authRoutes := router.Group("/auth")
	{
		authRoutes.POST("/verify", authHandler.VerifyToken)
		// Protected auth routes
		authRoutes.Use(authMiddleware.RequireAuth())
		authRoutes.GET("/user", authHandler.GetCurrentUser)
	}

	// Protected routes
	protectedRoutes := router.Group("/api")
	protectedRoutes.Use(authMiddleware.RequireAuth())
	{
		protectedRoutes.GET("/protected", authHandler.ProtectedExample)
		// Add more protected endpoints here as needed
	}

	// Start server
	log.Printf("Server starting on port %s", cfg.Port)
	if err := router.Run(":" + cfg.Port); err != nil {
		log.Fatalf("Failed to start server: %v", err)
	}
}