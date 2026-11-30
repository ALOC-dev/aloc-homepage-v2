import { FileText, Link2, Plus, X } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import {
  fetchFileBlob,
  isApiError,
  useAddMaterialLink,
  useAuth,
  useDeleteFile,
  useDeleteLink,
  useDeleteMaterial,
  useMaterial,
  useUploadMaterialFiles,
  type MaterialDetail,
} from '../api'
import MacAlert from './MacAlert'
import MaterialEditForm from './MaterialEditForm'
import {
  ALLOWED_EXTENSIONS,
  checkFiles,
  isHttpUrl,
  LINK_TITLE_MAX,
  LINK_URL_ERROR,
} from './materialRules'

type MaterialFile = MaterialDetail['files'][number]
type MaterialLink = MaterialDetail['links'][number]

/** 1234567 → "1.2MB" */
function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`
}

/** API 에러를 화면 문구로 */
function errorMessage(err: unknown) {
  if (!isApiError(err)) return '알 수 없는 오류가 발생했어요.'
  if (err.code === 'NETWORK_ERROR') return '서버에 연결할 수 없어요.'
  return err.message // 서버 메시지는 한글로 온다
}

/**
 * 첨부 파일을 새 탭에서 연다. 파일은 로그인이 필요해서 토큰을 붙여 받아온 뒤 연다.
 * 서버 응답을 기다린 뒤에 창을 열면 팝업 차단에 걸리므로 빈 탭부터 먼저 연다.
 */
async function openFile(file: MaterialFile) {
  const tab = window.open('', '_blank')
  try {
    const blob = await fetchFileBlob(file.url)
    if (tab) tab.location.href = URL.createObjectURL(blob)
  } catch {
    tab?.close()
    alert('파일을 열지 못했어요.')
  }
}

/** 삭제 확인창에 띄울 대상 */
type DeleteTarget =
  | { kind: 'material' }
  | { kind: 'file'; file: MaterialFile }
  | { kind: 'link'; link: MaterialLink }

/** 발표 상세 화면. 지식공유회 창 안에서 목록 대신 보여준다 */
export default function MaterialDetailView({
  materialId,
  onDeleted,
}: {
  materialId: number
  /** 발표를 삭제하면 목록으로 돌아가기 */
  onDeleted: () => void
}) {
  const { data: material, isPending, isError } = useMaterial(materialId)
  // 수정·삭제는 관리자만 (서버도 관리자만 허용)
  const { isAdmin } = useAuth()
  const [editing, setEditing] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)
  const [deleteError, setDeleteError] = useState('')

  const deleteMaterial = useDeleteMaterial()
  const deleteFile = useDeleteFile()
  const deleteLink = useDeleteLink()
  const deleting =
    deleteMaterial.isPending || deleteFile.isPending || deleteLink.isPending

  if (isPending) return <p className='text-sm text-muted'>불러오는 중…</p>
  if (isError)
    return <p className='text-sm text-muted'>발표를 불러오지 못했어요.</p>

  if (editing) {
    return (
      <MaterialEditForm
        material={material}
        onCancel={() => setEditing(false)}
        onSaved={() => setEditing(false)}
      />
    )
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    try {
      if (deleteTarget.kind === 'material') {
        await deleteMaterial.mutateAsync(materialId)
        setDeleteTarget(null)
        onDeleted()
        return
      }
      if (deleteTarget.kind === 'file')
        await deleteFile.mutateAsync(deleteTarget.file.id)
      else await deleteLink.mutateAsync(deleteTarget.link.id)
      setDeleteTarget(null)
    } catch (err) {
      setDeleteTarget(null)
      setDeleteError(errorMessage(err))
    }
  }

  const deleteAlert =
    deleteTarget?.kind === 'material'
      ? {
          title: `'${material.title}' 발표를 삭제할까요?`,
          message: '첨부 파일과 링크도 함께 삭제되고, 되돌릴 수 없어요.',
        }
      : deleteTarget?.kind === 'file'
        ? {
            title: `'${deleteTarget.file.originalName}' 파일을 삭제할까요?`,
            message: '삭제한 파일은 되돌릴 수 없어요.',
          }
        : deleteTarget?.kind === 'link'
          ? {
              title: `'${deleteTarget.link.title || deleteTarget.link.url}' 링크를 삭제할까요?`,
            }
          : null

  return (
    <article className='mx-auto flex max-w-2xl flex-col gap-6'>
      <div className='flex items-start gap-3'>
        <div className='min-w-0 flex-1'>
          <p className='text-sm font-medium text-muted'>
            {material.semester.name}
          </p>
          <h2 className='mt-1 font-display text-2xl font-bold text-ink'>
            {material.title}
          </h2>
          <p className='mt-1 text-sm text-muted'>
            {material.createdBy.name} ·{' '}
            {new Date(material.createdAt).toLocaleDateString('ko-KR')}
          </p>
        </div>

        {isAdmin && (
          <div className='flex shrink-0 gap-2'>
            <button
              type='button'
              onClick={() => setEditing(true)}
              className='rounded-md bg-black/5 px-3 py-1 text-xs font-medium text-ink hover:bg-black/10'
            >
              수정
            </button>
            <button
              type='button'
              onClick={() => setDeleteTarget({ kind: 'material' })}
              className='rounded-md bg-black/5 px-3 py-1 text-xs font-medium text-[#FF3B30] hover:bg-[#FF3B30]/10'
            >
              삭제
            </button>
          </div>
        )}
      </div>

      {deleteError && <ErrorText>{deleteError}</ErrorText>}

      {material.content && (
        <p className='text-sm leading-relaxed whitespace-pre-wrap text-ink'>
          {material.content}
        </p>
      )}

      <FilesSection
        materialId={material.id}
        files={material.files}
        onDelete={
          isAdmin
            ? (file) => {
                setDeleteError('')
                setDeleteTarget({ kind: 'file', file })
              }
            : undefined
        }
      />
      <LinksSection
        materialId={material.id}
        links={material.links}
        onDelete={
          isAdmin
            ? (link) => {
                setDeleteError('')
                setDeleteTarget({ kind: 'link', link })
              }
            : undefined
        }
      />

      {deleteAlert && (
        <MacAlert
          title={deleteAlert.title}
          message={deleteAlert.message}
          confirmLabel='삭제'
          cancelLabel='취소'
          destructive
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </article>
  )
}

/** 첨부 파일 목록 + 파일 추가 (로그인한 멤버 누구나) */
function FilesSection({
  materialId,
  files,
  onDelete,
}: {
  materialId: number
  files: MaterialFile[]
  /** 관리자일 때만 넘어온다 → 줄마다 삭제 버튼 */
  onDelete?: (file: MaterialFile) => void
}) {
  const uploadFiles = useUploadMaterialFiles()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')

  async function handlePick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? [])
    e.target.value = '' // 같은 파일을 다시 골라도 동작하도록
    if (picked.length === 0) return

    const invalid = checkFiles(picked)
    if (invalid) {
      setError(invalid)
      return
    }
    setError('')
    setProgress(0)
    try {
      // 성공하면 상세가 새로 불러와져서 목록에 바로 나타난다
      await uploadFiles.mutateAsync({
        materialId,
        files: picked,
        onProgress: setProgress,
      })
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <Section
      title='첨부 파일'
      action={
        <>
          <input
            ref={fileInputRef}
            type='file'
            multiple
            accept={ALLOWED_EXTENSIONS.join(',')}
            onChange={handlePick}
            className='hidden'
          />
          {uploadFiles.isPending ? (
            <span className='text-xs text-muted'>올리는 중 {progress}%</span>
          ) : (
            <AddButton onClick={() => fileInputRef.current?.click()}>
              파일 추가
            </AddButton>
          )}
        </>
      }
    >
      {files.length === 0 ? (
        <EmptyText>첨부 파일이 없어요.</EmptyText>
      ) : (
        <ul className='-mx-3 flex flex-col'>
          {files.map((file) => (
            <li key={file.id} className='flex items-center'>
              <button
                type='button'
                onClick={() => openFile(file)}
                className='flex min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-black/5'
              >
                <FileText
                  className='h-5 w-5 shrink-0 text-[#0A84FF]'
                  strokeWidth={1.75}
                />
                <span className='min-w-0 flex-1 truncate text-sm text-ink'>
                  {file.originalName}
                </span>
                <span className='shrink-0 text-xs text-muted'>
                  {formatSize(file.size)}
                </span>
              </button>
              {onDelete && (
                <DeleteButton
                  label={`${file.originalName} 삭제`}
                  onClick={() => onDelete(file)}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </Section>
  )
}

/** 링크 목록 + 링크 추가 (로그인한 멤버 누구나) */
function LinksSection({
  materialId,
  links,
  onDelete,
}: {
  materialId: number
  links: MaterialLink[]
  /** 관리자일 때만 넘어온다 → 줄마다 삭제 버튼 */
  onDelete?: (link: MaterialLink) => void
}) {
  const addLink = useAddMaterialLink()
  const [adding, setAdding] = useState(false)
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')

  function closeForm() {
    setAdding(false)
    setUrl('')
    setTitle('')
    setError('')
  }

  async function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (addLink.isPending) return
    const trimmed = url.trim()
    if (!isHttpUrl(trimmed)) {
      setError(LINK_URL_ERROR)
      return
    }
    setError('')
    try {
      await addLink.mutateAsync({
        materialId,
        url: trimmed,
        title: title.trim() || undefined,
      })
      closeForm()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <Section
      title='링크'
      action={
        !adding && (
          <AddButton onClick={() => setAdding(true)}>링크 추가</AddButton>
        )
      }
    >
      {links.length === 0 && !adding ? (
        <EmptyText>링크가 없어요.</EmptyText>
      ) : (
        <ul className='-mx-3 flex flex-col'>
          {links.map((link) => (
            <li key={link.id} className='flex items-center'>
              <a
                href={link.url}
                target='_blank'
                rel='noopener noreferrer'
                className='flex min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-2 hover:bg-black/5'
              >
                <Link2
                  className='h-5 w-5 shrink-0 text-[#0A84FF]'
                  strokeWidth={1.75}
                />
                <span className='min-w-0 flex-1 truncate text-sm text-ink'>
                  {link.title || link.url}
                </span>
                {link.title && (
                  <span className='max-w-[40%] shrink-0 truncate text-xs text-muted'>
                    {link.url}
                  </span>
                )}
              </a>
              {onDelete && (
                <DeleteButton
                  label={`${link.title || link.url} 삭제`}
                  onClick={() => onDelete(link)}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {adding && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className='mt-2 flex flex-col gap-1.5 rounded-lg bg-black/[0.03] p-3'
        >
          <input
            type='url'
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder='https://'
            aria-label='링크 주소'
            autoFocus
            className={inputClass}
          />
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={LINK_TITLE_MAX}
            placeholder='링크 이름 (선택, 예: 발표 영상)'
            aria-label='링크 이름'
            className={inputClass}
          />
          <div className='flex justify-end gap-2'>
            <button
              type='button'
              onClick={closeForm}
              disabled={addLink.isPending}
              className='rounded-md bg-black/5 px-3 py-1 text-xs font-medium text-ink hover:bg-black/10 disabled:opacity-50'
            >
              취소
            </button>
            <button
              type='submit'
              disabled={addLink.isPending}
              className='rounded-md bg-[#0A84FF] px-3 py-1 text-xs font-medium text-white hover:bg-[#0A84FF]/90 disabled:opacity-50'
            >
              {addLink.isPending ? '추가 중…' : '추가'}
            </button>
          </div>
        </form>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </Section>
  )
}

const inputClass =
  'w-full rounded-md border border-black/10 bg-white px-2.5 py-1.5 text-sm text-ink placeholder:text-muted focus:border-[#0A84FF] focus:ring-2 focus:ring-[#0A84FF]/20 focus:outline-none'

/** "첨부 파일", "링크" 묶음. 제목 오른쪽에 추가 버튼(action) */
function Section({
  title,
  action,
  children,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section>
      <div className='mb-2 flex items-center justify-between gap-3 border-b border-black/5 pb-2'>
        <h3 className='text-sm font-semibold text-muted'>{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

function AddButton({
  onClick,
  children,
}: {
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type='button'
      onClick={onClick}
      className='flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-[#0A84FF] hover:bg-[#0A84FF]/10'
    >
      <Plus className='h-3.5 w-3.5' strokeWidth={2.25} />
      {children}
    </button>
  )
}

/** 파일·링크 줄 오른쪽의 삭제(×) 버튼 (관리자만) */
function DeleteButton({
  label,
  onClick,
}: {
  label: string
  onClick: () => void
}) {
  return (
    <button
      type='button'
      onClick={onClick}
      className='ml-1 shrink-0 rounded-md p-1.5 text-muted hover:bg-[#FF3B30]/10 hover:text-[#FF3B30]'
      aria-label={label}
      title='삭제'
    >
      <X className='h-4 w-4' strokeWidth={2} />
    </button>
  )
}

function EmptyText({ children }: { children: ReactNode }) {
  return <p className='text-sm text-muted'>{children}</p>
}

function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p
      role='alert'
      className='mt-2 rounded-md bg-[#FF3B30]/10 px-3 py-2 text-sm text-[#FF3B30]'
    >
      {children}
    </p>
  )
}
