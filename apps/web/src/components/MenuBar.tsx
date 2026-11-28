import { CircleUserRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../api'
import alocLogo from '../assets/aloc-logo.png'

const timeFormatter = new Intl.DateTimeFormat('ko-KR', {
  month: 'long',
  day: 'numeric',
  weekday: 'short',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
})

const COHORT_START = new Date(2026, 8, 1)
const COHORT_END = new Date(2027, 1, 28)

function cohortProgress(date: Date) {
  const total = COHORT_END.getTime() - COHORT_START.getTime()
  const elapsed = date.getTime() - COHORT_START.getTime()
  return Math.min(100, Math.max(0, Math.round((elapsed / total) * 100)))
}

function BatteryIcon({
  percent,
  className,
}: {
  percent: number
  className?: string
}) {
  const fillWidth = Math.max(1, (percent / 100) * 15)

  return (
    <svg
      viewBox='0 0 22 11'
      fill='none'
      aria-hidden='true'
      className={className}
    >
      <rect
        x='0.5'
        y='0.5'
        width='18'
        height='10'
        rx='2.5'
        stroke='currentColor'
        strokeOpacity='0.7'
      />
      <rect
        x='2'
        y='2'
        width={fillWidth}
        height='7'
        rx='1.2'
        fill='currentColor'
      />
      <rect
        x='19.5'
        y='3.5'
        width='1.5'
        height='4'
        rx='0.8'
        fill='currentColor'
        fillOpacity='0.7'
      />
    </svg>
  )
}

export default function MenuBar() {
  const { user } = useAuth()
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1_000)
    return () => clearInterval(id)
  }, [])

  const percent = cohortProgress(now)

  return (
    <header className='fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between px-4 text-[15px] text-white sm:px-5'>
      <div
        className='pointer-events-none absolute inset-0 backdrop-blur-lg'
        style={{
          maskImage: 'linear-gradient(to bottom, black 55%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, black 55%, transparent 100%)',
        }}
      />

      <div className='relative flex items-center gap-2.5'>
        <img
          src={alocLogo}
          alt=''
          className='h-6 w-6 object-contain'
          draggable={false}
        />
        <span className='font-apple font-semibold'>ALOC</span>
      </div>

      <div className='relative flex items-center gap-3 font-apple text-white/90 tabular-nums'>
        <span className='flex items-center gap-1.5' title='6기 진행률'>
          {percent}%
          <BatteryIcon percent={percent} className='h-5 w-auto' />
        </span>
        <span>{timeFormatter.format(now)}</span>
        {user && (
          <UserMenu
            displayName={
              user.generation !== null
                ? `${user.generation}기 ${user.name}`
                : user.name
            }
          />
        )}
      </div>
    </header>
  )
}

/** 사람 아이콘을 누르면 이름과 "로그아웃"이 있는 드롭다운 메뉴가 열린다 */
function UserMenu({ displayName }: { displayName: string }) {
  const { logout } = useAuth()
  const [open, setOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  // 서버 요청이 실패해도 logout()이 화면을 로그아웃 상태로 바꾸고,
  // App.tsx가 로그인 상태를 보고 잠금화면으로 보낸다
  async function handleLogout() {
    if (loggingOut) return // 중복 클릭 방지
    setLoggingOut(true)
    try {
      await logout()
    } finally {
      setLoggingOut(false)
      setOpen(false)
    }
  }

  // 메뉴 바깥을 누르거나 Esc를 누르면 닫기
  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={rootRef} className='relative'>
      <button
        type='button'
        onClick={() => setOpen((v) => !v)}
        className={`flex rounded-md p-1 transition-colors hover:bg-white/15 ${
          open ? 'bg-white/20' : ''
        }`}
        aria-label='내 계정'
        aria-haspopup='menu'
        aria-expanded={open}
      >
        <CircleUserRound className='h-[18px] w-[18px]' strokeWidth={1.75} />
      </button>

      {open && (
        <div
          role='menu'
          className='absolute top-full right-0 mt-1.5 w-52 rounded-lg border border-black/10 bg-white/85 p-1 text-[13px] text-ink shadow-[0_10px_30px_-8px_rgba(0,0,0,0.35)] backdrop-blur-xl'
        >
          <p className='truncate px-2.5 py-1.5 font-semibold'>{displayName}</p>
          <div className='mx-1.5 my-1 h-px bg-black/10' />
          <button
            type='button'
            role='menuitem'
            onClick={handleLogout}
            disabled={loggingOut}
            className='w-full rounded-md px-2.5 py-1.5 text-left text-[#FF3B30] hover:bg-[#0A84FF] hover:text-white disabled:pointer-events-none disabled:opacity-50'
          >
            {loggingOut ? '로그아웃 중…' : '로그아웃'}
          </button>
        </div>
      )}
    </div>
  )
}
