import type { PropsWithChildren } from 'react'
import { useEffect, useState } from 'react'
import {
  AuthApiError,
  fetchCurrentUser,
  loginRequest,
  logoutRequest,
  registerRequest,
} from './authApi'
import type { AuthUser } from './authApi'
import { AuthContext } from './authContext'

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [initializationError, setInitializationError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    void fetchCurrentUser()
      .then((currentUser) => {
        if (active) {
          setUser(currentUser)
        }
      })
      .catch((error: unknown) => {
        if (!active || (error instanceof AuthApiError && error.status === 401)) {
          return
        }

        setInitializationError('We could not verify your session. Check your connection and try again.')
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  async function login(email: string, password: string) {
    const authenticatedUser = await loginRequest(email, password)
    setUser(authenticatedUser)
    setInitializationError(null)
    return authenticatedUser
  }

  async function register(name: string, email: string, password: string) {
    return registerRequest(name, email, password)
  }

  async function logout() {
    await logoutRequest()
    setUser(null)
    setInitializationError(null)
  }

  return (
    <AuthContext.Provider
      value={{ user, loading, initializationError, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  )
}
