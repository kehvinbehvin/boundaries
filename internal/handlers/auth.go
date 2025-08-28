package handlers

import (
	"net/http"
	"strings"

	"teaching.assistant/kevin/internal/auth"

	"github.com/gin-gonic/gin"
)

type AuthHandler struct {
	authMiddleware *auth.AuthMiddleware
}

func NewAuthHandler(authMiddleware *auth.AuthMiddleware) *AuthHandler {
	return &AuthHandler{
		authMiddleware: authMiddleware,
	}
}

// VerifyToken verifies a JWT token and returns user information
func (h *AuthHandler) VerifyToken(c *gin.Context) {
	authHeader := c.GetHeader("Authorization")
	if authHeader == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "bad_request",
			"message": "Authorization header is required",
		})
		return
	}

	if !strings.HasPrefix(authHeader, "Bearer ") {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":   "bad_request",
			"message": "Invalid authorization header format",
		})
		return
	}

	tokenString := strings.TrimPrefix(authHeader, "Bearer ")
	
	claims, err := h.authMiddleware.VerifyToken(tokenString)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"valid":   false,
			"error":   "invalid_token",
			"message": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"valid": true,
		"user": gin.H{
			"id":    claims.UserID,
			"email": claims.Email,
			"role":  claims.Role,
		},
	})
}

// GetCurrentUser returns the current user's information from the JWT token
func (h *AuthHandler) GetCurrentUser(c *gin.Context) {
	userID, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{
			"error":   "unauthorized",
			"message": "User not authenticated",
		})
		return
	}

	userEmail, _ := c.Get("user_email")
	userRole, _ := c.Get("user_role")

	c.JSON(http.StatusOK, gin.H{
		"user": gin.H{
			"id":    userID,
			"email": userEmail,
			"role":  userRole,
		},
	})
}

// ProtectedExample is an example protected endpoint
func (h *AuthHandler) ProtectedExample(c *gin.Context) {
	userID, _ := c.Get("user_id")
	userEmail, _ := c.Get("user_email")

	c.JSON(http.StatusOK, gin.H{
		"message": "This is a protected endpoint",
		"user": gin.H{
			"id":    userID,
			"email": userEmail,
		},
		"timestamp": c.Request.Header.Get("X-Request-ID"),
	})
}