import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { apiClient, ApiError } from '../services/api'
import { ApiUser, AuthUserResponse, ProtectedApiResponse, UserProfile } from '../types/auth'

interface UseUserProfileResult {
  profile: UserProfile | null
  loading: boolean
  error: string | null
  refetch: () => Promise<void>
}

export function useUserProfile(): UseUserProfileResult {
  const { user: supabaseUser, session } = useAuth()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchApiUser = async (): Promise<ApiUser | null> => {
    try {
      // First try the /auth/user endpoint
      const authResponse = await apiClient.get<AuthUserResponse>('/auth/user')
      return authResponse.user
    } catch (authError) {
      console.warn('Failed to fetch from /auth/user, trying /api/protected:', authError)
      
      try {
        // Fallback to /api/protected endpoint
        const protectedResponse = await apiClient.get<ProtectedApiResponse>('/api/protected')
        return protectedResponse.user
      } catch (protectedError) {
        throw protectedError
      }
    }
  }

  const fetchProfile = async (): Promise<void> => {
    if (!supabaseUser || !session) {
      setProfile(null)
      setLoading(false)
      setError(null)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const apiUser = await fetchApiUser()
      
      const newProfile: UserProfile = {
        supabaseUser,
        apiUser: apiUser || undefined,
        lastApiSync: new Date()
      }

      setProfile(newProfile)
    } catch (err) {
      const errorMessage = err instanceof ApiError 
        ? `API Error (${err.status}): ${err.message}`
        : err instanceof Error 
        ? err.message 
        : 'Failed to fetch user profile'
      
      console.error('Error fetching user profile:', err)
      setError(errorMessage)
      
      // Still set profile with Supabase user data even if API fails
      setProfile({
        supabaseUser,
        lastApiSync: new Date()
      })
    } finally {
      setLoading(false)
    }
  }

  const refetch = async (): Promise<void> => {
    await fetchProfile()
  }

  useEffect(() => {
    fetchProfile()
  }, [supabaseUser, session?.access_token])

  return {
    profile,
    loading,
    error,
    refetch
  }
}