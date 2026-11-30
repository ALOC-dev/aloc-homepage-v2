import { ChevronLeft, Plus } from 'lucide-react'
import { useState } from 'react'
import { useAuth, useMaterials, useSemesters, type Semester } from '../api'
import MacAlert from './MacAlert'
import MaterialDetailView from './MaterialDetailView'
import MaterialUploadForm from './MaterialUploadForm'
import { AddSemester, SemesterHeading } from './SemesterControls'
import TrafficLights from './TrafficLights'

function SlideThumbnail({ title }: { title: string }) {
  return (
    <div className='flex aspect-[4/3] flex-col overflow-hidden rounded-md border border-black/10 bg-white p-3 shadow-sm transition-shadow group-hover:shadow-md'>
      <div className='h-1 w-10 rounded-full bg-black/10' />
      <div className='flex flex-1 flex-col items-center justify-center gap-1.5 px-2 text-center'>
        <p className='line-clamp-2 text-[10px] font-semibold text-ink'>
          {title}
        </p>
        <div className='h-0.5 w-10 rounded-full bg-black/10' />
      </div>
    </div>
  )
}

function SemesterSection({
  semester,
  isAdmin,
  onOpen,
}: {
  semester: Semester
  isAdmin: boolean
  onOpen: (materialId: number) => void
}) {
  const { data: materials, isPending, isError } = useMaterials(semester.id)

  if (isPending) return null
  if (isError)
    return (
      <p className='text-sm text-muted'>
        {semester.name} 자료를 불러오지 못했어요.
      </p>
    )
  // 빈 학기는 일반 멤버에게는 숨기고, 관리자에게는 보여준다 (이름 수정·삭제를 위해)
  if (materials.length === 0 && !isAdmin) return null

  return (
    <section>
      <SemesterHeading semester={semester} isAdmin={isAdmin} />
      {materials.length === 0 ? (
        <p className='text-sm text-muted'>아직 발표가 없어요.</p>
      ) : (
        <div className='grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-x-6 gap-y-5'>
          {materials.map((m) => (
            <button
              key={m.id}
              className='group -m-1 flex cursor-pointer flex-col gap-2 rounded-lg p-1 text-left transition-colors hover:bg-black/5'
              type='button'
              onClick={() => onOpen(m.id)}
            >
              <SlideThumbnail title={m.title} />
              <div>
                <p className='line-clamp-2 text-sm font-medium text-ink group-hover:text-[#0A84FF]'>
                  {m.title}
                </p>
                {/* 발표를 올린 사람. 외부 발표자는 관리자가 제목에 이름을 넣는다 (팀 규칙) */}
                <p className='mt-0.5 truncate text-xs text-muted'>
                  {m.createdBy.name}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

export default function KnowledgeWindow({
  onClose,
  onMinimize,
  onToggleMaximize,
  maximized,
}: {
  onClose: () => void
  onMinimize: () => void
  onToggleMaximize: () => void
  maximized: boolean
}) {
  const { data: semesters, isPending, isError } = useSemesters()
  // 학기 추가·이름 수정·삭제는 관리자만
  const { isAdmin } = useAuth()
  // 카드를 누르면 그 발표의 상세 화면으로 바뀐다 (null이면 목록)
  const [selectedMaterialId, setSelectedMaterialId] = useState<number | null>(
    null,
  )
  // 발표 올리기 화면 (프로필 편집처럼 목록 자리에 보여준다)
  const [uploading, setUploading] = useState(false)
  // 발표는 올렸지만 파일·링크 일부가 실패했을 때 알림
  const [partialFailure, setPartialFailure] = useState(false)

  return (
    <section
      aria-label='지식공유회'
      className={`flex w-full flex-col overflow-hidden rounded-2xl bg-white shadow-[0_40px_80px_-24px_rgba(28,27,41,0.6)] transition-[height,max-width] duration-300 ease-out ${
        maximized
          ? 'h-[min(900px,90vh)] max-w-[1400px]'
          : 'h-[min(600px,80vh)] max-w-4xl'
      }`}
    >
      <header className='relative border-b border-black/5 py-4'>
        <div className='absolute top-1/2 left-5 flex -translate-y-1/2 items-center gap-3'>
          <TrafficLights
            onClose={onClose}
            onMinimize={onMinimize}
            onToggleMaximize={onToggleMaximize}
          />
          {/* 올리기 화면에서는 '취소' 버튼으로 나간다 (저장 중에 나가지 않도록) */}
          {selectedMaterialId !== null && !uploading && (
            <button
              type='button'
              onClick={() => setSelectedMaterialId(null)}
              className='rounded-md p-1 text-muted hover:bg-black/5'
              aria-label='발표 목록으로'
            >
              <ChevronLeft className='h-5 w-5' strokeWidth={2} />
            </button>
          )}
        </div>
        <div
          data-drag-handle
          className={`flex touch-none justify-center px-28 select-none ${
            maximized ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
          }`}
        >
          <h1 className='truncate font-display text-2xl font-bold text-ink'>
            지식공유회
          </h1>
        </div>
        {!uploading && (
          <div className='absolute top-1/2 right-5 -translate-y-1/2'>
            <button
              type='button'
              onClick={() => setUploading(true)}
              className='flex items-center gap-1 rounded-md bg-black/5 px-2.5 py-1 text-xs font-medium text-ink hover:bg-black/10'
            >
              <Plus className='h-3.5 w-3.5' strokeWidth={2.25} />
              발표 올리기
            </button>
          </div>
        )}
      </header>

      <div className='flex-1 overflow-y-auto px-10 py-8'>
        {uploading ? (
          <MaterialUploadForm
            onCancel={() => setUploading(false)}
            onCreated={(materialId, failed) => {
              setUploading(false)
              setSelectedMaterialId(materialId) // 올린 발표의 상세 화면으로 이동
              setPartialFailure(failed)
            }}
          />
        ) : selectedMaterialId !== null ? (
          <MaterialDetailView
            materialId={selectedMaterialId}
            onDeleted={() => setSelectedMaterialId(null)}
          />
        ) : isPending ? (
          <p className='text-sm text-muted'>불러오는 중…</p>
        ) : isError ? (
          <p className='text-sm text-muted'>발표 목록을 불러오지 못했어요.</p>
        ) : (
          <div className='flex flex-col gap-10'>
            {isAdmin && <AddSemester />}
            {semesters.length === 0 && (
              <p className='text-sm text-muted'>아직 발표 기록이 없어요.</p>
            )}
            {semesters.map((s) => (
              <SemesterSection
                key={s.id}
                semester={s}
                isAdmin={isAdmin}
                onOpen={setSelectedMaterialId}
              />
            ))}
          </div>
        )}
      </div>

      {partialFailure && (
        <MacAlert
          title='일부를 올리지 못했어요'
          message='발표는 올라갔지만 일부 파일이나 링크를 올리지 못했어요. 상세 화면에서 다시 추가해 주세요.'
          onConfirm={() => setPartialFailure(false)}
        />
      )}
    </section>
  )
}
