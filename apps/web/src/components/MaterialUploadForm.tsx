import { FileText, Link2, X } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import {
  isApiError,
  useAddMaterialLink,
  useCreateMaterial,
  useSemesters,
  useUploadMaterialFiles,
} from '../api'

/** 서버 규칙과 같게 맞춘다 (materials.router.ts, upload.ts의 attachment) */
const TITLE_MAX = 200
const CONTENT_MAX = 20000
const FILE_MAX_COUNT = 10
const LINK_TITLE_MAX = 200
const ALLOWED_EXTENSIONS = [
  '.pdf',
  '.ppt',
  '.pptx',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.hwp',
  '.hwpx',
  '.txt',
  '.md',
  '.zip',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
]

type LinkDraft = { url: string; title: string }

function isHttpUrl(value: string) {
  try {
    const { protocol } = new URL(value)
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

function extensionOf(name: string) {
  const dot = name.lastIndexOf('.')
  return dot >= 0 ? name.slice(dot).toLowerCase() : ''
}

/**
 * 발표 올리기 화면. 지식공유회 창 안에서 목록 대신 보여준다 (프로필 편집과 같은 방식).
 * 저장 순서: 발표 생성 → 파일 업로드 → 링크 추가
 */
export default function MaterialUploadForm({
  onCancel,
  onCreated,
}: {
  onCancel: () => void
  /** 올리기가 끝나면 새 발표 id를 넘긴다 (상세 화면으로 이동) */
  onCreated: (materialId: number) => void
}) {
  const { data: semesters = [] } = useSemesters()
  const [semesterId, setSemesterId] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [links, setLinks] = useState<LinkDraft[]>([])
  const [linkUrl, setLinkUrl] = useState('')
  const [linkTitle, setLinkTitle] = useState('')
  const [error, setError] = useState('')
  const [progress, setProgress] = useState<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const createMaterial = useCreateMaterial()
  const uploadFiles = useUploadMaterialFiles()
  const addMaterialLink = useAddMaterialLink()
  const [saving, setSaving] = useState(false)

  // 학기를 안 골랐으면 가장 최근 학기 (서버가 최신순으로 준다)
  const currentSemesterId = semesterId ?? semesters[0]?.id ?? null

  function handlePickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? [])
    e.target.value = '' // 같은 파일을 다시 골라도 동작하도록
    const invalid = picked.find(
      (f) => !ALLOWED_EXTENSIONS.includes(extensionOf(f.name)),
    )
    if (invalid) {
      setError(`'${invalid.name}'은(는) 올릴 수 없는 파일 형식이에요.`)
      return
    }
    if (files.length + picked.length > FILE_MAX_COUNT) {
      setError(`파일은 최대 ${FILE_MAX_COUNT}개까지 올릴 수 있어요.`)
      return
    }
    setError('')
    setFiles((list) => [...list, ...picked])
  }

  function addLink() {
    const url = linkUrl.trim()
    if (!url) return
    if (!isHttpUrl(url)) {
      setError('링크는 https://로 시작하는 주소로 입력해 주세요.')
      return
    }
    setError('')
    setLinks((list) => [...list, { url, title: linkTitle.trim() }])
    setLinkUrl('')
    setLinkTitle('')
  }

  async function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (saving) return

    if (currentSemesterId === null) {
      setError('학기가 없어요. 관리자에게 학기 추가를 부탁해 주세요.')
      return
    }
    if (!title.trim()) {
      setError('제목을 입력해 주세요.')
      return
    }
    // 링크 칸에 적어만 두고 '추가'를 안 눌렀으면 같이 올린다
    const pendingUrl = linkUrl.trim()
    if (pendingUrl && !isHttpUrl(pendingUrl)) {
      setError('링크는 https://로 시작하는 주소로 입력해 주세요.')
      return
    }
    const allLinks = pendingUrl
      ? [...links, { url: pendingUrl, title: linkTitle.trim() }]
      : links

    setError('')
    setSaving(true)

    // 1. 발표 만들기. 여기서 실패하면 아무것도 안 만들어진 상태
    let materialId: number
    try {
      const created = await createMaterial.mutateAsync({
        semesterId: currentSemesterId,
        title: title.trim(),
        content,
      })
      materialId = created.id
    } catch (err) {
      setSaving(false)
      setError(
        !isApiError(err)
          ? '알 수 없는 오류가 발생했어요.'
          : err.code === 'NETWORK_ERROR'
            ? '서버에 연결할 수 없어요.'
            : err.message,
      )
      return
    }

    // 2. 파일·링크 붙이기. 발표는 이미 만들어졌으므로 실패해도 상세 화면으로 보낸다
    //    (여기서 다시 '올리기'를 누르면 같은 발표가 또 만들어지기 때문)
    let failed = false
    try {
      if (files.length > 0) {
        setProgress(0)
        await uploadFiles.mutateAsync({
          materialId,
          files,
          onProgress: setProgress,
        })
      }
      for (const link of allLinks) {
        await addMaterialLink.mutateAsync({
          materialId,
          url: link.url,
          title: link.title || undefined,
        })
      }
    } catch {
      failed = true
    }

    setSaving(false)
    if (failed) {
      alert(
        '발표는 올렸지만 일부 파일이나 링크를 올리지 못했어요. 상세 화면에서 다시 추가해 주세요.',
      )
    }
    onCreated(materialId)
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className='mx-auto flex max-w-xl flex-col gap-4'
    >
      {/* 제목 + 버튼 (프로필 편집과 같은 배치) */}
      <div className='flex items-center gap-3'>
        <h2 className='min-w-0 flex-1 font-display text-2xl font-bold text-ink'>
          발표 올리기
        </h2>
        {progress !== null && saving && (
          <span className='text-xs text-muted'>파일 올리는 중 {progress}%</span>
        )}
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
          {saving ? '올리는 중…' : '올리기'}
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
        <Field label='학기' htmlFor='upload-semester'>
          <select
            id='upload-semester'
            value={currentSemesterId ?? ''}
            onChange={(e) => setSemesterId(Number(e.target.value))}
            disabled={semesters.length === 0}
            className={inputClass}
          >
            {semesters.length === 0 && <option value=''>학기 없음</option>}
            {semesters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label='제목' htmlFor='upload-title'>
          <input
            id='upload-title'
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={TITLE_MAX}
            placeholder='발표 제목 (외부 발표자는 이름도 함께)'
            className={inputClass}
          />
        </Field>

        <Field label='내용' htmlFor='upload-content'>
          <textarea
            id='upload-content'
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={CONTENT_MAX}
            rows={3}
            placeholder='발표 소개 (선택)'
            className={`${inputClass} resize-none`}
          />
        </Field>

        <Field label='파일' htmlFor='upload-files'>
          <input
            id='upload-files'
            ref={fileInputRef}
            type='file'
            multiple
            accept={ALLOWED_EXTENSIONS.join(',')}
            onChange={handlePickFiles}
            className='hidden'
          />
          {files.length > 0 && (
            <ul className='mb-2 flex flex-col gap-1'>
              {files.map((file, i) => (
                <ItemRow
                  key={`${i}-${file.name}`}
                  icon={<FileText className='h-4 w-4' strokeWidth={1.75} />}
                  label={file.name}
                  onRemove={() =>
                    setFiles((list) => list.filter((_, j) => j !== i))
                  }
                  disabled={saving}
                />
              ))}
            </ul>
          )}
          <SmallButton
            onClick={() => fileInputRef.current?.click()}
            disabled={saving || files.length >= FILE_MAX_COUNT}
          >
            파일 선택 ({files.length}/{FILE_MAX_COUNT})
          </SmallButton>
        </Field>

        <Field label='링크' htmlFor='upload-link-url'>
          {links.length > 0 && (
            <ul className='mb-2 flex flex-col gap-1'>
              {links.map((link, i) => (
                <ItemRow
                  key={`${i}-${link.url}`}
                  icon={<Link2 className='h-4 w-4' strokeWidth={1.75} />}
                  label={link.title || link.url}
                  onRemove={() =>
                    setLinks((list) => list.filter((_, j) => j !== i))
                  }
                  disabled={saving}
                />
              ))}
            </ul>
          )}
          <div className='flex flex-col gap-1.5'>
            <input
              id='upload-link-url'
              type='url'
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder='https://'
              className={inputClass}
            />
            <div className='flex gap-1.5'>
              <input
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                maxLength={LINK_TITLE_MAX}
                placeholder='링크 이름 (선택, 예: 발표 영상)'
                aria-label='링크 이름'
                className={inputClass}
              />
              <SmallButton onClick={addLink} disabled={saving}>
                추가
              </SmallButton>
            </div>
          </div>
        </Field>
      </div>
    </form>
  )
}

const inputClass =
  'w-full rounded-md border border-black/10 bg-white px-2.5 py-1.5 text-sm text-ink placeholder:text-muted focus:border-[#0A84FF] focus:ring-2 focus:ring-[#0A84FF]/20 focus:outline-none disabled:bg-black/5'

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

function ItemRow({
  icon,
  label,
  onRemove,
  disabled,
}: {
  icon: ReactNode
  label: string
  onRemove: () => void
  disabled: boolean
}) {
  return (
    <li className='flex items-center gap-2 rounded-md bg-white px-2 py-1 text-sm text-ink'>
      <span className='shrink-0 text-[#0A84FF]'>{icon}</span>
      <span className='min-w-0 flex-1 truncate'>{label}</span>
      <button
        type='button'
        onClick={onRemove}
        disabled={disabled}
        className='rounded p-0.5 text-muted hover:bg-black/5 disabled:opacity-50'
        aria-label={`${label} 빼기`}
      >
        <X className='h-3.5 w-3.5' strokeWidth={2} />
      </button>
    </li>
  )
}

function SmallButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type='button'
      onClick={onClick}
      disabled={disabled}
      className='shrink-0 rounded-md border border-black/10 bg-white px-2.5 py-1 text-xs text-ink hover:bg-black/5 disabled:opacity-50'
    >
      {children}
    </button>
  )
}
