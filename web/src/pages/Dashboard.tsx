import { useAuth } from '../contexts/AuthContext'
import { useUserProfile } from '../hooks/useUserProfile'

export function Dashboard() {
  const { signOut } = useAuth()
  const { profile, loading, error, refetch } = useUserProfile()

  const handleSignOut = async () => {
    await signOut()
  }

  const handleRefresh = async () => {
    await refetch()
  }

  if (loading && !profile) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#f8f9fa'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ 
            width: '40px', 
            height: '40px', 
            border: '4px solid #e0e0e0', 
            borderTop: '4px solid #007bff', 
            borderRadius: '50%', 
            animation: 'spin 1s linear infinite',
            margin: '0 auto 1rem'
          }} />
          <p style={{ color: '#666' }}>Loading your dashboard...</p>
        </div>
      </div>
    )
  }

  return (
    <div style={{
      minHeight: '100vh',
      padding: '2rem',
      backgroundColor: '#f8f9fa'
    }}>
      <header style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '2rem',
        padding: '1rem',
        backgroundColor: 'white',
        borderRadius: '8px',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
      }}>
        <h1 style={{ margin: 0, color: '#333' }}>Dashboard</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <span style={{ color: '#666' }}>
            Welcome, {profile?.supabaseUser.email}
          </span>
          <button
            onClick={handleSignOut}
            style={{
              padding: '0.5rem 1rem',
              backgroundColor: '#dc3545',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >
            Sign Out
          </button>
        </div>
      </header>

      <div style={{ display: 'grid', gap: '2rem', gridTemplateColumns: '1fr 1fr' }}>
        {/* Supabase User Info */}
        <div style={{
          backgroundColor: 'white',
          padding: '2rem',
          borderRadius: '8px',
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
        }}>
          <h2 style={{ marginTop: 0, color: '#333', fontSize: '1.5rem' }}>Supabase Profile</h2>
          {profile?.supabaseUser && (
            <div style={{ color: '#666' }}>
              <p><strong>User ID:</strong> {profile.supabaseUser.id}</p>
              <p><strong>Email:</strong> {profile.supabaseUser.email}</p>
              <p><strong>Email Confirmed:</strong> {profile.supabaseUser.email_confirmed_at ? 'Yes' : 'No'}</p>
              <p><strong>Last Sign In:</strong> {profile.supabaseUser.last_sign_in_at ? new Date(profile.supabaseUser.last_sign_in_at).toLocaleString() : 'N/A'}</p>
              <p><strong>Created:</strong> {new Date(profile.supabaseUser.created_at).toLocaleString()}</p>
            </div>
          )}
        </div>

        {/* Go API User Info */}
        <div style={{
          backgroundColor: 'white',
          padding: '2rem',
          borderRadius: '8px',
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ marginTop: 0, color: '#333', fontSize: '1.5rem' }}>Go API Profile</h2>
            <button
              onClick={handleRefresh}
              disabled={loading}
              style={{
                padding: '0.5rem 1rem',
                backgroundColor: '#28a745',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: loading ? 'not-allowed' : 'pointer',
                opacity: loading ? 0.6 : 1
              }}
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
          
          {error && (
            <div style={{
              padding: '1rem',
              backgroundColor: '#f8d7da',
              color: '#721c24',
              borderRadius: '4px',
              marginBottom: '1rem',
              fontSize: '0.9rem'
            }}>
              <strong>Error:</strong> {error}
            </div>
          )}
          
          {profile?.apiUser ? (
            <div style={{ color: '#666' }}>
              <p><strong>API User ID:</strong> {profile.apiUser.id}</p>
              <p><strong>Email:</strong> {profile.apiUser.email}</p>
              <p><strong>Role:</strong> {profile.apiUser.role}</p>
              <p><strong>Last Synced:</strong> {profile.lastApiSync ? profile.lastApiSync.toLocaleString() : 'N/A'}</p>
            </div>
          ) : (
            <div style={{
              padding: '1rem',
              backgroundColor: '#fff3cd',
              color: '#856404',
              borderRadius: '4px',
              fontSize: '0.9rem'
            }}>
              {loading ? 'Loading API profile...' : 'Unable to fetch API profile. The Go server might not be running on localhost:8080'}
            </div>
          )}
        </div>
      </div>

      {/* Additional Info Section */}
      <div style={{
        backgroundColor: 'white',
        padding: '2rem',
        borderRadius: '8px',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
        marginTop: '2rem'
      }}>
        <h2 style={{ marginTop: 0, color: '#333' }}>Authentication Status</h2>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '2rem', color: '#666' }}>
          <div>
            <h3 style={{ color: '#333', fontSize: '1.1rem' }}>Frontend Auth</h3>
            <p>✅ Supabase authentication active</p>
            <p>✅ JWT token available</p>
            <p>✅ Protected routes working</p>
          </div>
          <div>
            <h3 style={{ color: '#333', fontSize: '1.1rem' }}>Backend Integration</h3>
            <p>{profile?.apiUser ? '✅' : '❌'} Go API connection</p>
            <p>{profile?.apiUser ? '✅' : '❌'} JWT validation</p>
            <p>{error ? '❌' : '✅'} API endpoints accessible</p>
          </div>
          <div>
            <h3 style={{ color: '#333', fontSize: '1.1rem' }}>Data Sync</h3>
            <p>{profile?.lastApiSync ? '✅' : '❌'} Profile synchronized</p>
            <p>{profile?.apiUser?.email === profile?.supabaseUser.email ? '✅' : '⚠️'} Email consistency</p>
            <p>{profile?.apiUser?.id === profile?.supabaseUser.id ? '✅' : '⚠️'} User ID match</p>
          </div>
        </div>
      </div>

      <style>
        {`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}
      </style>
    </div>
  )
}