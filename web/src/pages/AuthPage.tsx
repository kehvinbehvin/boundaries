import { useState, useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import { AuthForm } from '../components/AuthForm'
import { useAuth } from '../contexts/AuthContext'
import { AuthMode } from '../types/auth'

export function AuthPage() {
  const [mode, setMode] = useState<AuthMode>('signin')
  const { user, loading } = useAuth()

  const handleToggleMode = () => {
    setMode(current => current === 'signin' ? 'signup' : 'signin')
  }

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100vh' 
      }}>
        Loading...
      </div>
    )
  }

  if (user) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#f8f9fa',
      padding: '1rem'
    }}>
      <div>
        <h1 style={{ 
          textAlign: 'center', 
          marginBottom: '2rem',
          color: '#333'
        }}>
          Welcome to Your App
        </h1>
        <AuthForm mode={mode} onToggleMode={handleToggleMode} />
      </div>
    </div>
  )
}