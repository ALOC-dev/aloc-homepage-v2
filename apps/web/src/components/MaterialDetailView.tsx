import { FileText, Link2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { fetchFileBlob, useMaterial, type MaterialDetail } from '../api'

type MaterialFile = MaterialDetail['files'][number]

/** 1234567 → "1.2MB" */
function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`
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

/** 발표 상세 화면. 지식공유회 창 안에서 목록 대신 보여준다 */
export default function MaterialDetailView({
  materialId,
}: {
  materialId: number
}) {
  const { data: material, isPending, isError } = useMaterial(materialId)

  if (isPending) return <p className='text-sm text-muted'>불러오는 중…</p>
  if (isError)
    return <p className='text-sm text-muted'>발표를 불러오지 못했어요.</p>

  return (
    <article className='mx-auto flex max-w-2xl flex-col gap-6'>
      <div>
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

      {material.content && (
        <p className='text-sm leading-relaxed whitespace-pre-wrap text-ink'>
          {material.content}
        </p>
      )}

      <Section title='첨부 파일' empty='첨부 파일이 없어요.'>
        {material.files.map((file) => (
          <li key={file.id}>
            <button
              type='button'
              onClick={() => openFile(file)}
              className='flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-black/5'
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
          </li>
        ))}
      </Section>

      <Section title='링크' empty='링크가 없어요.'>
        {material.links.map((link) => (
          <li key={link.id}>
            <a
              href={link.url}
              target='_blank'
              rel='noopener noreferrer'
              className='flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-black/5'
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
          </li>
        ))}
      </Section>
    </article>
  )
}

/** "첨부 파일", "링크" 묶음. 항목이 없으면 empty 문구를 보여준다 */
function Section({
  title,
  empty,
  children,
}: {
  title: string
  empty: string
  children: ReactNode[]
}) {
  return (
    <section>
      <h3 className='mb-2 border-b border-black/5 pb-2 text-sm font-semibold text-muted'>
        {title}
      </h3>
      {children.length > 0 ? (
        <ul className='-mx-3 flex flex-col'>{children}</ul>
      ) : (
        <p className='text-sm text-muted'>{empty}</p>
      )}
    </section>
  )
}
