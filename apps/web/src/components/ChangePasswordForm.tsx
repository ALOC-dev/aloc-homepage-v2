import { useState } from 'react'

/**
 * 첫 로그인 비밀번호 변경 폼. 잠금화면(LockScreen) 안에서 로그인 폼 대신 보여준다.
 * 스타일은 LockScreen.css를 같이 쓴다.
 */
export default function ChangePasswordForm() {
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')

  // TODO: 다음 단계에서 입력값 검사(8~72자, 두 칸 일치) + changePassword() 연결
  function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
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

      <button type='submit' className='lock-screen__submit'>
        비밀번호 변경
      </button>
      <p id='change-password-error' className='lock-screen__error' role='alert'>
        {error}
      </p>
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
