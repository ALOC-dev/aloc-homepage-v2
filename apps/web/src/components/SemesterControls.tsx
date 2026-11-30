import { Pencil, Plus, Trash2 } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import {
  isApiError,
  useCreateSemester,
  useDeleteSemester,
  useUpdateSemester,
  type Semester,
} from '../api'
import MacAlert from './MacAlert'

/** 서버 규칙과 같게 맞춘다 (materials.router.ts semesterBody) */
const SEMESTER_PATTERN = /^\d{4}-[12]$/
const FORMAT_ERROR =
  "학기는 '2026-2'처럼 '연도-1' 또는 '연도-2'로 입력해 주세요."

function errorMessage(err: unknown) {
  if (!isApiError(err)) return '알 수 없는 오류가 발생했어요.'
  if (err.code === 'NETWORK_ERROR') return '서버에 연결할 수 없어요.'
  return err.message // 서버 메시지는 한글로 온다 (예: 이미 있는 학기입니다.)
}

/** 학기 이름 입력칸 + [취소] [저장]. 추가·이름 수정에서 같이 쓴다 */
function SemesterNameForm({
  initialName,
  submitLabel,
  busy,
  onSubmit,
  onCancel,
}: {
  initialName: string
  submitLabel: string
  busy: boolean
  /** 실패하면 에러 문구를 돌려준다 */
  onSubmit: (name: string) => Promise<string | null>
  onCancel: () => void
}) {
  const [name, setName] = useState(initialName)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const trimmed = name.trim()
    if (!SEMESTER_PATTERN.test(trimmed)) {
      setError(FORMAT_ERROR)
      return
    }
    setError('')
    const failed = await onSubmit(trimmed)
    if (failed) setError(failed)
  }

  return (
    <form onSubmit={handleSubmit} noValidate className='flex flex-col gap-1.5'>
      <div className='flex items-center gap-2'>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && !busy) onCancel()
          }}
          placeholder='2026-2'
          aria-label='학기 이름'
          autoFocus
          className='w-32 rounded-md border border-black/10 bg-white px-2.5 py-1 text-sm text-ink placeholder:text-muted focus:border-[#0A84FF] focus:ring-2 focus:ring-[#0A84FF]/20 focus:outline-none'
        />
        <button
          type='button'
          onClick={onCancel}
          disabled={busy}
          className='rounded-md bg-black/5 px-3 py-1 text-xs font-medium text-ink hover:bg-black/10 disabled:opacity-50'
        >
          취소
        </button>
        <button
          type='submit'
          disabled={busy}
          className='rounded-md bg-[#0A84FF] px-3 py-1 text-xs font-medium text-white hover:bg-[#0A84FF]/90 disabled:opacity-50'
        >
          {busy ? '저장 중…' : submitLabel}
        </button>
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </form>
  )
}

/** 목록 맨 위 '학기 추가' (관리자만) */
export function AddSemester() {
  const createSemester = useCreateSemester()
  const [open, setOpen] = useState(false)

  if (!open) {
    return (
      <button
        type='button'
        onClick={() => setOpen(true)}
        className='flex items-center gap-1 self-start rounded-md px-2 py-0.5 text-xs font-medium text-[#0A84FF] hover:bg-[#0A84FF]/10'
      >
        <Plus className='h-3.5 w-3.5' strokeWidth={2.25} />
        학기 추가
      </button>
    )
  }

  return (
    <SemesterNameForm
      initialName=''
      submitLabel='추가'
      busy={createSemester.isPending}
      onCancel={() => setOpen(false)}
      onSubmit={async (name) => {
        try {
          await createSemester.mutateAsync({ name })
          setOpen(false)
          return null
        } catch (err) {
          return errorMessage(err)
        }
      }}
    />
  )
}

/**
 * 학기 제목. 관리자면 옆에 이름 수정·삭제 버튼.
 * 발표가 남은 학기는 서버가 삭제를 막는다 (409)
 */
export function SemesterHeading({
  semester,
  isAdmin,
}: {
  semester: Semester
  isAdmin: boolean
}) {
  const updateSemester = useUpdateSemester()
  const deleteSemester = useDeleteSemester()
  const [renaming, setRenaming] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  async function handleDelete() {
    try {
      await deleteSemester.mutateAsync(semester.id)
      setConfirmingDelete(false)
    } catch (err) {
      setConfirmingDelete(false)
      setDeleteError(
        isApiError(err) && err.code === 'CONFLICT'
          ? '발표가 남아 있는 학기는 삭제할 수 없어요. 발표를 먼저 삭제하거나 다른 학기로 옮겨 주세요.'
          : errorMessage(err),
      )
    }
  }

  if (renaming) {
    return (
      <div className='mb-4'>
        <SemesterNameForm
          initialName={semester.name}
          submitLabel='저장'
          busy={updateSemester.isPending}
          onCancel={() => setRenaming(false)}
          onSubmit={async (name) => {
            try {
              await updateSemester.mutateAsync({
                semesterId: semester.id,
                name,
              })
              setRenaming(false)
              return null
            } catch (err) {
              return errorMessage(err)
            }
          }}
        />
      </div>
    )
  }

  return (
    <div className='mb-4'>
      <div className='group flex items-center gap-1'>
        <h2 className='text-sm font-semibold text-muted'>{semester.name}</h2>
        {isAdmin && (
          <>
            <IconButton
              label={`${semester.name} 이름 수정`}
              onClick={() => {
                setDeleteError('')
                setRenaming(true)
              }}
            >
              <Pencil className='h-3.5 w-3.5' strokeWidth={2} />
            </IconButton>
            <IconButton
              label={`${semester.name} 삭제`}
              danger
              onClick={() => {
                setDeleteError('')
                setConfirmingDelete(true)
              }}
            >
              <Trash2 className='h-3.5 w-3.5' strokeWidth={2} />
            </IconButton>
          </>
        )}
      </div>
      {deleteError && <ErrorText>{deleteError}</ErrorText>}

      {confirmingDelete && (
        <MacAlert
          title={`'${semester.name}' 학기를 삭제할까요?`}
          message='발표가 남아 있는 학기는 삭제할 수 없어요.'
          confirmLabel='삭제'
          cancelLabel='취소'
          destructive
          busy={deleteSemester.isPending}
          onConfirm={handleDelete}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}
    </div>
  )
}

function IconButton({
  label,
  danger = false,
  onClick,
  children,
}: {
  label: string
  danger?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type='button'
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`rounded-md p-1 text-muted ${
        danger
          ? 'hover:bg-[#FF3B30]/10 hover:text-[#FF3B30]'
          : 'hover:bg-black/5 hover:text-ink'
      }`}
    >
      {children}
    </button>
  )
}

function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p
      role='alert'
      className='mt-1.5 rounded-md bg-[#FF3B30]/10 px-3 py-2 text-sm text-[#FF3B30]'
    >
      {children}
    </p>
  )
}
