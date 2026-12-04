import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Spinner from './Spinner'

// Where to send a signed-out user:
// - Manual sign-out (flagged by AuthContext.signOut) → home page.
// - Automatic logout (expired session) → sign-in, keeping the page they were
//   on so they're returned there after logging back in.
function SignedOutRedirect({ pathname }) {
  const manual = sessionStorage.getItem('matonya:manual-signout') === '1'
  if (manual) {
    // StrictMode renders components twice in dev — clearing synchronously
    // would make the second render see "automatic". Clear once both have run.
    queueMicrotask(() => sessionStorage.removeItem('matonya:manual-signout'))
    return <Navigate to="/" replace />
  }
  return <Navigate to="/sign-in" state={{ from: pathname }} replace />
}

export function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <Spinner fullPage />
  if (!user) return <SignedOutRedirect pathname={location.pathname} />
  return children
}

export function RequireAdmin({ children }) {
  const { user, isAdmin, loading, profile } = useAuth()
  const location = useLocation()

  if (loading || (user && !profile)) return <Spinner fullPage />
  if (!user) return <SignedOutRedirect pathname={location.pathname} />
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center">
        <h1 className="text-2xl mb-3">Access denied</h1>
        <p className="text-smoke text-sm">
          This area is restricted to store administrators.
        </p>
      </div>
    )
  }
  return children
}
