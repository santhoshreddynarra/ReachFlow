import { createContext } from 'react'
import type { AuthUser } from './authApi'

export type AuthContextValue = {
  user: AuthUser | null
  loading: boolean
  initializationError: string | null
  login: (email: string, password: string) => Promise<AuthUser>
  register: (name: string, email: string, password: string) => Promise<AuthUser>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
