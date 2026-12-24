'use client'

import Image from 'next/image'
import { SantaHat } from '@/components/santa-hat'
import { useChristmas } from '@/components/festive-layer'
import { useEffect, useState } from 'react'
import { Eye, EyeOff, Check, MailCheck } from '@/components/ui/icons'
import { Link } from 'react-router-dom'
import { useSettingsStore } from '@/store/settings-store'
import { RegisterFormData, registerSchema } from '@/validation/auth'
import { useOAuthLogin, useRegisterUser } from '@/queries/auth/auth'
import { GoogleButton } from '@/components/page/auth/google-button'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useRootNavigate } from '@/utils/use-root-navigate'

export function SignupForm() {
  const christmas = useChristmas()
  const [showPassword, setShowPassword] = useState(false)
  const [passwordStrength, setPasswordStrength] = useState(0)
  /** The email a confirmation link went to, once the account is made. */
  const [sentTo, setSentTo] = useState<string | null>(null)
  const rootNavigate = useRootNavigate()

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    // Check each field when the user leaves it, then as they fix it, not only at the end.
    mode: 'onTouched',
    defaultValues: { email: '', username: '', password: '', confirmPassword: '' },
  })

  const { mutateAsync: registerUser, isPending } = useRegisterUser()
  const { mutate: oauthLogin, isPending: isGoogleRedirecting } = useOAuthLogin()
  const { setOnboardingCompleted } = useSettingsStore()

  const passwordValue = watch('password') || ''
  const confirmPasswordValue = watch('confirmPassword') || ''

  const getPasswordStrength = (password: string) => {
    let strength = 0
    if (password.length >= 8) strength++
    if (password.length >= 12) strength++
    if (/[A-Z]/.test(password)) strength++
    if (/[0-9]/.test(password)) strength++
    if (/[^A-Za-z0-9]/.test(password)) strength++
    return strength
  }

  useEffect(() => {
    setPasswordStrength(getPasswordStrength(passwordValue))
  }, [passwordValue])

  const onSubmit = async (data: RegisterFormData) => {
    // Errors are shown as a toast by useRegisterUser.
    const result = await registerUser(data).catch(() => null)
    if (!result) return
    // A new account always goes through setup, whatever this device did before.
    setOnboardingCompleted(false)
    if (result.needsConfirmation) setSentTo(data.email)
    else rootNavigate('/onboarding')
  }

  const isSaving = isSubmitting || isPending

  const handleGoogleSignUp = () => {
    // New accounts reach onboarding on their own; an existing one must not be reset.
    oauthLogin({ provider: 'google' })
  }

  const strengthColor =
    passwordStrength <= 2 ? 'bg-red-500' :
    passwordStrength <= 3 ? 'bg-amber-500' :
    'bg-emerald-500'

  const strengthLabel =
    passwordStrength <= 2 ? 'Weak' :
    passwordStrength <= 3 ? 'Fair' :
    'Strong'

  const inputBase =
    'w-full bg-white dark:bg-zinc-800/70 border border-gray-200 dark:border-zinc-700 rounded-2xl px-4 py-3.5 text-[15px] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-white focus:border-transparent transition-ui'

  const errorClass = 'text-xs text-red-500 mt-1.5 pl-1'
  const hintClass = 'text-xs text-gray-400 dark:text-zinc-500 mt-1.5 pl-1'

  if (sentTo) {
    return (
      <div className="w-full max-w-sm mx-auto flex flex-col items-center text-center">
        <div className="w-14 h-14 rounded-full bg-emerald-500/10 flex items-center justify-center mb-5">
          <MailCheck className="w-7 h-7 text-emerald-600 dark:text-emerald-400" />
        </div>
        <h1 className="text-[28px] font-bold text-gray-900 dark:text-white leading-tight">Check your email</h1>
        <p className="text-sm text-gray-500 dark:text-zinc-400 mt-2">
          We sent a link to <span className="font-medium text-gray-900 dark:text-white">{sentTo}</span>. Tap it to
          confirm your account, then you&apos;re in.
        </p>
        <p className="text-xs text-gray-400 dark:text-zinc-500 mt-3">Not there? Check your spam folder.</p>
        <Link
          to="/signin"
          className="w-full mt-7 bg-gray-900 dark:bg-white text-white dark:text-gray-900 rounded-2xl py-3.5 font-semibold text-[15px] hover:opacity-90 active:scale-[0.98] transition-ui"
        >
          Go to sign in
        </Link>
      </div>
    )
  }

  return (
    <div className="w-full max-w-sm mx-auto">
      {/* Logo & heading */}
      <div className="flex flex-col items-center mb-7">
        <div className="relative w-[72px] h-[72px] rounded-[20px] overflow-hidden mb-5 shadow-md flex items-center justify-center">
          <Image
            src="/icon-512.png"
            alt="Fico"
            width={72}
            height={72}
            className="w-[72px] h-[72px] object-cover"
          />
          {christmas && <SantaHat />}
        </div>
        <h1 className="text-[28px] font-bold text-gray-900 dark:text-white leading-tight">
          Create your account
        </h1>
        <p className="text-sm text-gray-500 dark:text-zinc-400 mt-1.5 text-center">
          It takes less than a minute
        </p>
      </div>

      <form onSubmit={e => void handleSubmit(onSubmit)(e)} noValidate className="space-y-3">
        <div>
          <input
            type="email"
            placeholder="Email address"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            className={inputBase}
            {...register('email', { setValueAs: v => (v ?? '').trim().toLowerCase() })}
          />
          {errors.email && <p className={errorClass}>{errors.email.message}</p>}
        </div>
        <div>
          <input
            type="text"
            placeholder="Username"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className={inputBase}
            {...register('username', { setValueAs: v => (v ?? '').trim() })}
          />
          {errors.username
            ? <p className={errorClass}>{errors.username.message}</p>
            : <p className={hintClass}>You can sign in with this or your email.</p>}
        </div>
        <div>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Password"
              autoComplete="new-password"
              className={`${inputBase} pr-11`}
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {passwordValue && (
            <div className="flex items-center gap-2 mt-2 px-1">
              <div className="flex-1 flex gap-1">
                {[1, 2, 3, 4, 5].map(i => (
                  <div
                    key={i}
                    className={`h-1 flex-1 rounded-full transition-ui ${i <= passwordStrength ? strengthColor : 'bg-gray-200 dark:bg-zinc-700'}`}
                  />
                ))}
              </div>
              <span className="text-xs text-gray-500 dark:text-zinc-400 w-10 text-right">{strengthLabel}</span>
            </div>
          )}
          {errors.password
            ? <p className={errorClass}>{errors.password.message}</p>
            : !passwordValue && <p className={hintClass}>At least 8 characters. Any letters, numbers or symbols.</p>}
        </div>
        <div>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Confirm password"
              autoComplete="new-password"
              className={`${inputBase} pr-11`}
              {...register('confirmPassword')}
            />
            {confirmPasswordValue && passwordValue === confirmPasswordValue && (
              <div className="absolute right-3.5 top-1/2 -translate-y-1/2 w-5 h-5 bg-emerald-500 rounded-full flex items-center justify-center">
                <Check className="w-3 h-3 text-white" />
              </div>
            )}
          </div>
          {errors.confirmPassword && <p className={errorClass}>{errors.confirmPassword.message}</p>}
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={isSaving}
            className="w-full bg-gray-900 dark:bg-white text-white dark:text-gray-900 rounded-2xl py-3.5 font-semibold text-[15px] hover:opacity-90 active:scale-[0.98] transition-ui disabled:opacity-40"
          >
            {isSaving ? 'Creating account…' : 'Create account'}
          </button>
        </div>
      </form>

      <div className="flex items-center gap-3 my-5">
        <div className="flex-1 h-px bg-gray-200 dark:bg-zinc-700" />
        <span className="text-xs text-gray-400 dark:text-zinc-500">or</span>
        <div className="flex-1 h-px bg-gray-200 dark:bg-zinc-700" />
      </div>
      <GoogleButton onClick={handleGoogleSignUp} label="Sign up with Google" disabled={isSaving || isGoogleRedirecting} />

      <p className="text-center text-[13px] text-gray-500 dark:text-zinc-400 mt-6">
        Already have an account?{' '}
        <Link to="/signin" className="text-gray-900 dark:text-white font-semibold hover:underline">
          Sign in
        </Link>
      </p>

      <p className="text-center text-[11px] text-gray-400 dark:text-zinc-600 mt-3 leading-relaxed">
        By continuing, you agree to our{' '}
        <Link to="#" className="underline hover:text-gray-600 dark:hover:text-zinc-400">Terms</Link>
        {' '}and{' '}
        <Link to="#" className="underline hover:text-gray-600 dark:hover:text-zinc-400">Privacy Policy</Link>
      </p>
    </div>
  )
}
