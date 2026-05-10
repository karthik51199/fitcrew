import { useState } from 'react'
import UsernameInput from '../components/auth/UsernameInput'
import PinPad from '../components/auth/PinPad'

export default function Login() {
  const [step, setStep] = useState('username') // 'username' or 'pin'
  const [username, setUsername] = useState('')
  const [isExistingUser, setIsExistingUser] = useState(false)

  function handleUsernameSubmit(name, exists) {
    setUsername(name)
    setIsExistingUser(exists)
    setStep('pin')
  }

  function handleBack() {
    setStep('username')
    setUsername('')
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 bg-bg">
      <div className="mb-10 text-center">
        <h1 className="text-4xl font-extrabold text-primary mb-1">FitCrew</h1>
        <p className="text-text-muted text-sm">Accountability with your crew</p>
      </div>

      {step === 'username' ? (
        <UsernameInput onSubmit={handleUsernameSubmit} />
      ) : (
        <PinPad
          username={username}
          isExistingUser={isExistingUser}
          onBack={handleBack}
        />
      )}
    </div>
  )
}
