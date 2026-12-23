import React, { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'
import * as yup from 'yup'
import { useNavigate, Link } from 'react-router-dom'
import { Lock, User, Eye, EyeOff, Loader2, Mail } from 'lucide-react'
import { FiAlertCircle } from 'react-icons/fi'
import { motion } from 'framer-motion'
import useAuthStore from '../store/authStore'
import { toast } from 'react-hot-toast'
import { useTeacherLanguage } from '../context/TeacherLanguageContext'

const FORGOT_TOAST_ID = 'auth-forgot-password'

const schema = yup.object({
  email: yup
    .string()
    .email('gali email sax ah ')
    .required('buuxi emailka'),
  password: yup
    .string()
    .min(6, 'password ku wuxuu noqon karaa ugu yaraan 6 xaraf')
    .required('buuxi passwordka'),
})

// Animation variants
const containerVariants = {
  hidden: { opacity: 0, y: 50 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.6,
      staggerChildren: 0.1
    }
  }
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4 }
  }
}

const formVariants = {
  hidden: { opacity: 0, scale: 0.95 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.5, delay: 0.2 }
  }
}

function Login() {
  const { t } = useTeacherLanguage()
  const navigate = useNavigate()
  const { login, forgotPassword, isLoading, isRequestingReset, isAuthenticated, user } = useAuthStore()
  const [signingIn, setSigningIn] = React.useState(false)
  const [loginError, setLoginError] = React.useState('')
  const [showPassword, setShowPassword] = React.useState(false)
  const [showForgotPassword, setShowForgotPassword] = React.useState(false)
  const [forgotEmail, setForgotEmail] = React.useState('')
  const [forgotResetLink, setForgotResetLink] = React.useState('')
  const [forgotMessage, setForgotMessage] = React.useState('')

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(schema),
  })

  useEffect(() => {
    if (isAuthenticated) {
      navigate(user?.role === 'teacher' ? '/teacher/dashboard' : '/dashboard')
    }
  }, [isAuthenticated, navigate, user])

  const onSubmit = async (data) => {
    if (signingIn) return
    setSigningIn(true)
    setLoginError('')
    try {
      const result = await login(data)
      if (result?.success) {
        const destination = result.user?.role === 'teacher' ? '/teacher/dashboard' : '/dashboard'
        navigate(destination)
      } else {
        setLoginError(result?.message || t('loginError'))
        setSigningIn(false)
      }
    } catch (err) {
      setLoginError(err?.message || t('loginError'))
      setSigningIn(false)
    }
  }

  const handleForgotPassword = async (e) => {
    e.preventDefault()

    if (!forgotEmail.trim()) {
      return
    }

    toast.loading(t('forgotPasswordLoading'), { id: FORGOT_TOAST_ID })
    const result = await forgotPassword({ email: forgotEmail.trim() })
    toast.dismiss(FORGOT_TOAST_ID)
    setForgotResetLink(result.resetLink || '')
    setForgotMessage(result.message || '')
    setShowForgotPassword(false)
    setForgotEmail('')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-secondary-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <motion.div
        className="max-w-md w-full space-y-8"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* Header */}
        <motion.div className="text-center" variants={itemVariants}>
          <motion.div 
            className="mx-auto h-16 w-16 bg-primary-600 rounded-full flex items-center justify-center"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <Lock className="h-8 w-8 text-white" />
          </motion.div>
          <motion.h2 
            className="mt-6 text-3xl font-bold text-gray-900"
            variants={itemVariants}
          >
            {t('appName')}
          </motion.h2>
          <motion.p 
            className="mt-2 text-lg text-gray-600"
            variants={itemVariants}
          >
            {t('appSubtitle')}
          </motion.p>
          <motion.p 
            className="mt-2 text-sm text-gray-500"
            variants={itemVariants}
          >
            {t('loginSubtitle')}
          </motion.p>
        </motion.div>

        {/* Form */}
        <motion.div 
          className="bg-white rounded-2xl shadow-xl p-8 space-y-6"
          variants={formVariants}
          whileHover={{ boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)" }}
        >
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* Email Field */}
            <motion.div variants={itemVariants}>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                {t('emailLabel')}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-gray-400" />
                </div>
                <motion.input
                  {...register('email')}
                  type="email"
                  id="email"
                  autoComplete="email"
                  className={`block w-full pl-10 pr-3 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-colors ${
                    errors.email 
                      ? 'border-red-300 bg-red-50' 
                      : 'border-gray-300 hover:border-gray-400'
                  }`}
                  placeholder={t('emailPlaceholder')}
                  whileFocus={{ scale: 1.02 }}
                />
              </div>
              {errors.email && (
                <motion.p 
                  className="mt-2 text-sm text-red-600"
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  {errors.email.message}
                </motion.p>
              )}
            </motion.div>

            {/* Password Field */}
            <motion.div variants={itemVariants}>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                {t('passwordLabel')}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400" />
                </div>
                <motion.input
                  {...register('password')}
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  autoComplete="current-password"
                  className={`block w-full pl-10 pr-12 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-colors ${
                    errors.password 
                      ? 'border-red-300 bg-red-50' 
                      : 'border-gray-300 hover:border-gray-400'
                  }`}
                  placeholder={t('passwordPlaceholder')}
                  whileFocus={{ scale: 1.02 }}
                />
                <motion.button
                  type="button"
                  className="absolute inset-y-0 right-0 pr-3 flex items-center"
                  onClick={() => setShowPassword(!showPassword)}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5 text-gray-400 hover:text-gray-600" />
                  ) : (
                    <Eye className="h-5 w-5 text-gray-400 hover:text-gray-600" />
                  )}
                </motion.button>
              </div>
              {errors.password && (
                <motion.p 
                  className="mt-2 text-sm text-red-600"
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  {errors.password.message}
                </motion.p>
              )}
            </motion.div>

            <div className="flex items-center justify-between text-sm">
              <button
                type="button"
                onClick={() => setShowForgotPassword((prev) => !prev)}
                className="font-medium text-primary-600 hover:text-primary-500 transition-colors"
              >
                {t('forgotPassword')}
              </button>
            </div>

            {/* Inline error so the failure is visible next to the button */}
            {loginError && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                <FiAlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{loginError}</span>
              </p>
            )}

            {/* Submit Button */}
            <motion.button
              type="submit"
              disabled={signingIn || isLoading}
              aria-busy={signingIn}
              className="w-full flex justify-center items-center text-black py-3 px-4 border border-black rounded-lg shadow-sm text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              variants={itemVariants}
              whileHover={{ scale: signingIn ? 1 : 1.02 }}
              whileTap={{ scale: signingIn ? 1 : 0.98 }}
            >
              {signingIn ? (
                <>
                  <Loader2 className="animate-spin -ml-1 mr-3 h-5 w-5" />
                  Gelaya...
                </>
              ) : (
                t('signIn') || 'Gal'
              )}
            </motion.button>
          </form>

          {showForgotPassword && (
            <form onSubmit={handleForgotPassword} className="space-y-3 border-t border-gray-200 pt-4">
              <label htmlFor="forgotEmail" className="block text-sm font-medium text-gray-700">
                Emailkaaga geli si aad u hesho dib-u-hagaajinta passwordka
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="forgotEmail"
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  autoComplete="email"
                  className="block w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder={t('emailPlaceholder')}
                />
              </div>
              <button
                type="submit"
                disabled={isRequestingReset || signingIn}
                className="flex w-full items-center justify-center gap-2 py-2 px-4 rounded-lg bg-primary-600 text-white text-sm font-medium disabled:opacity-50"
              >
                {isRequestingReset && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {isRequestingReset ? 'Diraya...' : 'Dib u hagaajinta passwordka'}
              </button>
            </form>
          )}

          {forgotResetLink && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-medium">{t('resetPasswordLink')}</p>
              <a href={forgotResetLink} className="break-all text-emerald-700 underline">
                {forgotResetLink}
              </a>
            </div>
          )}

          {forgotMessage && !forgotResetLink && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
              {forgotMessage}
            </div>
          )}

          {/* Footer */}
          <motion.div 
            className="text-center pt-4 border-t border-gray-200"
            variants={itemVariants}
          >
            <p className="text-sm text-gray-600">
              {t('noAccount')} {' '}
              <Link 
                to="/signup" 
                className="font-medium text-primary-600 hover:text-primary-500 transition-colors"
              >
                {t('signUp')}
              </Link>
            </p>
          </motion.div>
        </motion.div>

        {/* Bottom Text */}
      
      </motion.div>
    </div>
  )
}

export default Login
