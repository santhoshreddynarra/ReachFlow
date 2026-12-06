import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthApiError } from '../auth/authApi'
import { useAuth } from '../auth/useAuth'
import AuthField from '../components/AuthField'
import AuthLayout from '../components/AuthLayout'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function getPasswordBytes(password: string) {
  return new TextEncoder().encode(password).length
}

function RegisterPage() {
  const { register, initializationError } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFieldErrors({})
    setFormError(null)

    const errors: Record<string, string> = {}
    const trimmedName = name.trim()
    if (trimmedName.length === 0 || trimmedName.length > 120) {
      errors.name = 'Enter your name (up to 120 characters).'
    }
    if (!EMAIL_PATTERN.test(email.trim()) || email.trim().length > 254) {
      errors.email = 'Enter a valid email address.'
    }
    const passwordBytes = getPasswordBytes(password)
    if (passwordBytes < 8 || passwordBytes > 72) {
      errors.password = 'Use a password between 8 and 72 bytes.'
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    setSubmitting(true)
    try {
      await register(trimmedName, email.trim().toLowerCase(), password)
      navigate('/login', {
        replace: true,
        state: { notice: 'Your account is ready. Sign in to continue.' },
      })
    } catch (error) {
      if (error instanceof AuthApiError) {
        setFieldErrors(error.fields)
        setFormError(error.message)
      } else {
        setFormError('We could not create your account. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      description="Start building more thoughtful business conversations."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#315e45] hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {initializationError && (
        <p role="status" className="mt-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {initializationError}
        </p>
      )}

      <form className="mt-8 space-y-5" noValidate onSubmit={handleSubmit}>
        <AuthField
          id="name"
          label="Full name"
          type="text"
          autoComplete="name"
          value={name}
          onChange={setName}
          error={fieldErrors.name}
          maxLength={120}
        />
        <AuthField
          id="email"
          label="Work email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
          error={fieldErrors.email}
          maxLength={254}
        />
        <AuthField
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          error={fieldErrors.password}
          maxLength={72}
        />

        {formError && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
            {formError}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#244d3b] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-[#183d2b] disabled:cursor-not-allowed disabled:opacity-65"
        >
          {submitting && (
            <span
              aria-hidden="true"
              className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
            />
          )}
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  )
}

export default RegisterPage
