import { useState } from 'react'
import { isApiError, useAuth } from '../api'

/** 서버 규칙과 같게 맞춘다 (apps/server/src/common/password.ts) */
const MIN_LENGTH = 8
const MAX_LENGTH = 72

/** 입력값 검사. 문제가 없으면 null */
function validate(newPassword: string, confirmPassword: string) {
  if (!newPassword) return '새 비밀번호를 입력해 주세요.'
  if (newPassword.length < MIN_LENGTH)
    return `비밀번호는 ${MIN_LENGTH}자 이상이어야 해요.`
  if (newPassword.length > MAX_LENGTH)
    return `비밀번호는 ${MAX_LENGTH}자 이하여야 해요.`
  if (!confirmPassword) return '새 비밀번호를 한 번 더 입력해 주세요.'
  if (newPassword !== confirmPassword) return '두 비밀번호가 서로 달라요.'
  return null
}

/**
 * 첫 로그인 비밀번호 변경 폼. 잠금화면(LockScreen) 안에서 로그인 폼 대신 보여준다.
 * 스타일은 LockScreen.css를 같이 쓴다.
 */
export default function ChangePasswordForm() {
  const { changePassword, logout } = useAuth()
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (isSubmitting) return

    const invalid = validate(newPassword, confirmPassword)
    if (invalid) {
      setError(invalid)
      return
    }

    setError('')
    setIsSubmitting(true)
    try {
      await changePassword(newPassword)
      // 성공하면 로그인 상태가 바뀌면서 App이 자동으로 데스크톱을 보여준다
    } catch (err) {
      if (!isApiError(err)) setError('알 수 없는 오류가 발생했어요.')
      else if (err.code === 'NETWORK_ERROR')
        setError('서버에 연결할 수 없어요.')
      else setError(err.message) // 서버 메시지는 한글로 온다
    } finally {
      setIsSubmitting(false)
    }
  }

  // 잘못된 계정으로 들어왔을 때 빠져나가기. 로그아웃하면 잠금화면이 로그인 폼으로 돌아간다
  async function handleSwitchAccount() {
    if (isSubmitting) return
    setIsSubmitting(true)
    try {
      await logout()
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form className='lock-screen__form' onSubmit={handleSubmit} noValidate>
      <p className='lock-screen__hint'>
        첫 로그인이에요. 사용할 새 비밀번호를 정해 주세요.
      </p>

      <PasswordInput
        id='change-password-new'
        label='새 비밀번호'
        value={newPassword}
        onChange={(v) => {
          setNewPassword(v)
          setError('')
        }}
        describedBy={error ? 'change-password-error' : undefined}
      />
      <PasswordInput
        id='change-password-confirm'
        label='새 비밀번호 확인'
        value={confirmPassword}
        onChange={(v) => {
          setConfirmPassword(v)
          setError('')
        }}
        describedBy={error ? 'change-password-error' : undefined}
      />

      <button
        type='submit'
        className='lock-screen__submit'
        disabled={isSubmitting}
      >
        {isSubmitting ? '변경 중…' : '비밀번호 변경'}
      </button>
      <p id='change-password-error' className='lock-screen__error' role='alert'>
        {error}
      </p>

      <button
        type='button'
        className='lock-screen__link'
        onClick={handleSwitchAccount}
        disabled={isSubmitting}
      >
        다른 계정으로 로그인
      </button>
    </form>
  )
}

/** 잠금화면 비밀번호 칸과 같은 모양 (눈 아이콘으로 보이기/숨기기) */
function PasswordInput({
  id,
  label,
  value,
  onChange,
  describedBy,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  describedBy?: string
}) {
  const [show, setShow] = useState(false)

  return (
    <>
      <label className='lock-screen__sr-only' htmlFor={id}>
        {label}
      </label>
      <div className='lock-screen__input-wrap'>
        <input
          id={id}
          type={show ? 'text' : 'password'}
          autoComplete='new-password'
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={label}
          aria-describedby={describedBy}
        />
        <button
          type='button'
          className='lock-screen__password-toggle'
          aria-label={show ? `${label} 숨기기` : `${label} 표시`}
          aria-controls={id}
          aria-pressed={show}
          onClick={() => setShow((v) => !v)}
        >
          <svg viewBox='0 0 24 24' fill='none' aria-hidden='true'>
            <path d='M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z' />
            <circle cx='12' cy='12' r='3' />
            {show && <path d='m3 3 18 18' />}
          </svg>
        </button>
      </div>
    </>
  )
}
