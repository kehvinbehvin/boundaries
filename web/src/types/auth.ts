import { User, Session } from '@supabase/supabase-js'

export interface AuthContextType {
  user: User | null
  session: Session | null
  loading: boolean
  signUp: (email: string, password: string) => Promise<any>
  signIn: (email: string, password: string) => Promise<any>
  signInWithGoogle: () => Promise<any>
  signOut: () => Promise<void>
}

export interface AuthFormData {
  email: string
  password: string
}

export type AuthMode = 'signin' | 'signup'

// Go API response types
export interface ApiUser {
  id: string
  email: string
  role: string
}

export interface AuthVerifyResponse {
  valid: boolean
  user?: ApiUser
  error?: string
  message?: string
}

export interface AuthUserResponse {
  user: ApiUser
}

export interface ProtectedApiResponse {
  message: string
  user: ApiUser
  timestamp: string | null
}

// Combined user profile with both Supabase and API data
export interface UserProfile {
  supabaseUser: User
  apiUser?: ApiUser
  lastApiSync?: Date
}