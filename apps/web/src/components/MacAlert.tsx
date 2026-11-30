import { type ReactNode, useEffect } from 'react'

/**
 * 맥 스타일 알림창 (가운데 작은 창: 앱 아이콘, 제목, 설명, 버튼).
 * - cancelLabel을 주면 [취소] [확인] 두 버튼 → 삭제 확인 등
 * - cancelLabel이 없으면 [확인] 한 버튼 → 단순 알림
 * Esc는 취소(버튼이 하나면 확인)로 처리한다.
 */
export default function MacAlert({
  title,
  message,
  confirmLabel = '확인',
  cancelLabel,
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  title: string
  message?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  /** 삭제처럼 되돌릴 수 없는 작업이면 확인 버튼을 빨간 글씨로 */
  destructive?: boolean
  /** 처리 중이면 버튼을 잠근다 */
  busy?: boolean
  onConfirm: () => void
  onCancel?: () => void
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || busy) return
      if (onCancel) onCancel()
      else onConfirm()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [busy, onCancel, onConfirm])

  return (
    <div className='fixed inset-0 z-50 flex items-center justify-center bg-black/20 px-6'>
      <div
        role='alertdialog'
        aria-modal='true'
        aria-labelledby='mac-alert-title'
        className='flex w-[260px] flex-col items-center rounded-xl border border-black/10 bg-[#ececec]/95 px-4 pt-5 pb-4 text-center shadow-[0_20px_50px_-12px_rgba(0,0,0,0.5)] backdrop-blur-xl'
      >
        <img
          src='/images/aloc-symbol.png'
          alt=''
          className='h-14 w-14 object-contain'
          draggable={false}
        />
        <h2
          id='mac-alert-title'
          className='mt-3 text-[13px] leading-snug font-bold text-ink'
        >
          {title}
        </h2>
        {message && (
          <p className='mt-1.5 text-[11px] leading-snug text-ink/80'>
            {message}
          </p>
        )}

        <div className='mt-4 flex w-full gap-2'>
          {cancelLabel && onCancel && (
            <button
              type='button'
              onClick={onCancel}
              disabled={busy}
              className='flex-1 rounded-md border border-black/10 bg-white py-1 text-[13px] text-ink shadow-sm hover:bg-white/80 disabled:opacity-50'
            >
              {cancelLabel}
            </button>
          )}
          <button
            type='button'
            onClick={onConfirm}
            disabled={busy}
            autoFocus
            className={`flex-1 rounded-md py-1 text-[13px] font-medium shadow-sm disabled:opacity-50 ${
              destructive
                ? 'border border-black/10 bg-white text-[#FF3B30] hover:bg-white/80'
                : 'bg-[#0A84FF] text-white hover:bg-[#0A84FF]/90'
            }`}
          >
            {busy ? '처리 중…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
