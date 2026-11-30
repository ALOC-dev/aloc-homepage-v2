import { type ReactNode, useState } from 'react'
import {
  isApiError,
  useSemesters,
  useUpdateMaterial,
  type MaterialDetail,
} from '../api'
import { CONTENT_MAX, TITLE_MAX } from './materialRules'

/**
 * 발표 수정 화면 (관리자). 발표 올리기·프로필 편집과 같은 배치.
 * 파일·링크는 상세 화면에서 따로 추가·삭제한다.
 */
export default function MaterialEditForm({
  material,
  onCancel,
  onSaved,
}: {
  material: MaterialDetail
  onCancel: () => void
  onSaved: () => void
}) {
  const { data: semesters = [] } = useSemesters()
  const [semesterId, setSemesterId] = useState(material.semester.id)
  const [title, setTitle] = useState(material.title)
  const [content, setContent] = useState(material.content)
  const [error, setError] = useState('')
  const updateMaterial = useUpdateMaterial()
  const saving = updateMaterial.isPending

  async function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (saving) return
    if (!title.trim()) {
      setError('제목을 입력해 주세요.')
      return
    }
    setError('')
    try {
      await updateMaterial.mutateAsync({
        materialId: material.id,
        semesterId, // 바꾸면 다른 학기로 옮겨진다
        title: title.trim(),
        content,
      })
      onSaved()
    } catch (err) {
      setError(
        !isApiError(err)
          ? '알 수 없는 오류가 발생했어요.'
          : err.code === 'NETWORK_ERROR'
            ? '서버에 연결할 수 없어요.'
            : err.message,
      )
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className='mx-auto flex max-w-xl flex-col gap-4'
    >
      <div className='flex items-center gap-3'>
        <h2 className='min-w-0 flex-1 font-display text-2xl font-bold text-ink'>
          발표 수정
        </h2>
        <button
          type='button'
          onClick={onCancel}
          disabled={saving}
          className='rounded-md bg-black/5 px-3 py-1 text-xs font-medium text-ink hover:bg-black/10 disabled:opacity-50'
        >
          취소
        </button>
        <button
          type='submit'
          disabled={saving}
          className='rounded-md bg-[#0A84FF] px-3 py-1 text-xs font-medium text-white hover:bg-[#0A84FF]/90 disabled:opacity-50'
        >
          {saving ? '저장 중…' : '완료'}
        </button>
      </div>

      {error && (
        <p
          role='alert'
          className='rounded-md bg-[#FF3B30]/10 px-3 py-2 text-sm text-[#FF3B30]'
        >
          {error}
        </p>
      )}

      <div className='flex flex-col divide-y divide-black/5 border-t border-black/5'>
        <Field label='학기' htmlFor='edit-semester'>
          <select
            id='edit-semester'
            value={semesterId}
            onChange={(e) => setSemesterId(Number(e.target.value))}
            className={inputClass}
          >
            {semesters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label='제목' htmlFor='edit-title'>
          <input
            id='edit-title'
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={TITLE_MAX}
            className={inputClass}
          />
        </Field>

        <Field label='내용' htmlFor='edit-content'>
          <textarea
            id='edit-content'
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={CONTENT_MAX}
            rows={6}
            placeholder='발표 소개 (선택)'
            className={`${inputClass} resize-none`}
          />
        </Field>
      </div>

      <p className='text-xs text-muted'>
        첨부 파일과 링크는 상세 화면에서 추가·삭제할 수 있어요.
      </p>
    </form>
  )
}

const inputClass =
  'w-full rounded-md border border-black/10 bg-white px-2.5 py-1.5 text-sm text-ink placeholder:text-muted focus:border-[#0A84FF] focus:ring-2 focus:ring-[#0A84FF]/20 focus:outline-none'

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor: string
  children: ReactNode
}) {
  return (
    <div className='flex items-start gap-3 py-3'>
      <label
        htmlFor={htmlFor}
        className='w-16 shrink-0 pt-1.5 text-right text-sm font-medium text-muted'
      >
        {label}
      </label>
      <div className='min-w-0 flex-1'>{children}</div>
    </div>
  )
}
