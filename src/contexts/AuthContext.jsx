import { createContext, useContext, useState, useEffect, useMemo } from 'react'
import { supabase } from '../supabaseClient'

const AuthContext = createContext(null)

async function checkUsername(username) {
  const { data, error } = await supabase.rpc('check_username_exists', {
    target_username: username.toLowerCase()
  })
  if (error) throw error
  return data
}

async function isRegistrationLocked() {
  const { data, error } = await supabase
    .from('app_settings')
    .select('registration_locked')
    .single()
  if (error) throw error
  return data.registration_locked
}

async function signUp(username, pin) {
  const email = `${username.toLowerCase()}@fitcrew.local`
  const { data, error } = await supabase.auth.signUp({
    email,
    password: pin,
  })
  if (error) throw error
  return data
}

async function signIn(username, pin) {
  const email = `${username.toLowerCase()}@fitcrew.local`
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: pin,
  })
  if (error) throw error
  return data
}

async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

async function changePIN(newPin) {
  const { error } = await supabase.auth.updateUser({
    password: newPin,
  })
  if (error) throw error
}

async function getLoginAttempts(username) {
  const { data, error } = await supabase.rpc('check_login_lockout', { p_username: username })
  if (error) throw error
  return data
}

async function recordFailedAttempt(username) {
  const { error } = await supabase.rpc('record_login_attempt', { p_username: username, p_success: false })
  if (error) throw error
}

async function clearLoginAttempts(username) {
  const { error } = await supabase.rpc('record_login_attempt', { p_username: username, p_success: true })
  if (error) throw error
}

function isLockedOut(attempts) {
  if (!attempts) return false
  return attempts.locked === true
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
    }).catch(() => {
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })

    return () => subscription.unsubscribe()
  }, [])

  const value = useMemo(() => ({
    session,
    user: session?.user ?? null,
    loading,
    checkUsername,
    isRegistrationLocked,
    signUp,
    signIn,
    signOut,
    changePIN,
    getLoginAttempts,
    recordFailedAttempt,
    clearLoginAttempts,
    isLockedOut,
  }), [session, loading])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
