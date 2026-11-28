import { type PointerEvent as ReactPointerEvent, useRef, useState } from 'react'
import { useAlbums, useAuthImage } from '../api'
import type { PreviewPhoto } from './PhotoPreviewWindow'
import TrafficLights from './TrafficLights'

/** 홈 위젯에 보여줄 사진 수 */
const WIDGET_PHOTO_COUNT = 6

/**
 * 사진 앱(PhotosAppWindow)과 같은 조건으로 앨범 목록을 받는다.
 * 조건이 같으면 요청이 한 번만 나가고 결과를 같이 쓴다.
 */
const ALBUM_LIST_QUERY = { page: 1, size: 100 }

const MENU_BAR_HEIGHT = 56

type DragStart = {
  x: number
  y: number
  posX: number
  posY: number
  rect: DOMRect
}

export default function PhotoWindow({
  onOpenPhoto,
  onPointerDownCapture,
}: {
  onOpenPhoto: (photo: PreviewPhoto) => void
  onPointerDownCapture?: () => void
}) {
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const [closed, setClosed] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [maximized, setMaximized] = useState(false)
  const sectionRef = useRef<HTMLElement>(null)

  // 최근 앨범들의 대표 사진. 사진이 없는 앨범은 건너뛴다 (팀 결정: 앨범 대표사진 6장)
  const albumsQuery = useAlbums(ALBUM_LIST_QUERY)
  const covers = (albumsQuery.data?.data ?? [])
    .filter((a) => a.coverUrl !== null)
    .slice(0, WIDGET_PHOTO_COUNT)
  const dragStart = useRef<DragStart>({
    x: 0,
    y: 0,
    posX: 0,
    posY: 0,
    rect: new DOMRect(),
  })

  function handlePointerDown(e: ReactPointerEvent<HTMLElement>) {
    if (maximized || !sectionRef.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragStart.current = {
      x: e.clientX,
      y: e.clientY,
      posX: pos.x,
      posY: pos.y,
      rect: sectionRef.current.getBoundingClientRect(),
    }
    setDragging(true)
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLElement>) {
    if (!dragging) return
    const { rect, x, y, posX, posY } = dragStart.current

    const minDx = -rect.left
    const maxDx = window.innerWidth - rect.right
    const minDy = MENU_BAR_HEIGHT - rect.top
    const maxDy = window.innerHeight - rect.bottom

    const dx = Math.min(Math.max(e.clientX - x, minDx), maxDx)
    const dy = Math.min(Math.max(e.clientY - y, minDy), maxDy)

    setPos({ x: posX + dx, y: posY + dy })
  }

  function handlePointerUp(e: ReactPointerEvent<HTMLElement>) {
    e.currentTarget.releasePointerCapture(e.pointerId)
    setDragging(false)
  }

  if (closed) return null

  return (
    <section
      ref={sectionRef}
      aria-label='사진'
      onPointerDownCapture={onPointerDownCapture}
      className={`pointer-events-auto w-full overflow-hidden rounded-2xl bg-white shadow-[0_30px_60px_-20px_rgba(28,27,41,0.55)] transition-[max-width] duration-300 ease-out ${
        maximized ? 'max-w-3xl' : 'max-w-xl'
      }`}
      style={{
        transform: `translate(${pos.x}px, ${pos.y}px)`,
        transition: dragging ? 'none' : 'transform 200ms ease-out',
        position: 'relative',
        zIndex: dragging ? 20 : 'auto',
      }}
    >
      <header
        className={`flex items-center gap-4 border-b border-black/5 px-4 py-3 select-none ${
          maximized ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
        }`}
        style={{ touchAction: 'none' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        <TrafficLights
          onClose={() => setClosed(true)}
          onMinimize={() => setCollapsed((v) => !v)}
          onToggleMaximize={() => setMaximized((v) => !v)}
        />
        <p className='font-display text-sm font-semibold text-muted'>사진</p>
      </header>

      {!collapsed &&
        (albumsQuery.isError ? (
          <p className='p-4 text-sm text-muted'>사진을 불러오지 못했어요.</p>
        ) : !albumsQuery.isPending && covers.length === 0 ? (
          <p className='p-4 text-sm text-muted'>아직 사진이 없어요.</p>
        ) : (
          <div
            className={`grid gap-2 p-3 transition-[grid-template-columns] duration-300 ease-out ${
              maximized ? 'grid-cols-4' : 'grid-cols-3'
            }`}
          >
            {albumsQuery.isPending
              ? // 불러오는 동안 빈 칸 6개
                Array.from({ length: WIDGET_PHOTO_COUNT }, (_, i) => (
                  <div
                    key={i}
                    className='aspect-square rounded-lg bg-black/10'
                  />
                ))
              : covers.map((album) => (
                  <CoverTile
                    key={album.id}
                    url={album.coverUrl!}
                    title={album.title}
                    onOpen={onOpenPhoto}
                  />
                ))}
          </div>
        ))}
    </section>
  )
}

/** 대표 사진 한 칸 (아래에 앨범 제목). 누르면 미리보기 창을 연다 */
function CoverTile({
  url,
  title,
  onOpen,
}: {
  url: string
  title: string
  onOpen: (photo: PreviewPhoto) => void
}) {
  // 미리보기 창에도 같은 주소를 넘겨야 해서 AuthImage 대신 hook을 직접 쓴다
  const { src } = useAuthImage(url)

  return (
    <button
      type='button'
      disabled={!src}
      // 서버 사진에는 파일명·설명이 없어서 미리보기 창 제목에 앨범 제목을 쓴다 (팀 결정)
      onClick={() => src && onOpen({ fileName: title, caption: title, src })}
      className='group relative aspect-square cursor-pointer overflow-hidden rounded-lg bg-black/10'
      aria-label={`${title} 사진 크게 보기`}
    >
      {src && (
        <img
          src={src}
          alt={title}
          draggable={false}
          className='h-full w-full object-cover transition-transform duration-300 group-hover:scale-110'
        />
      )}
      <span className='absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/60 to-transparent px-2 pt-6 pb-1.5 text-left text-[11px] font-medium text-white'>
        {title}
      </span>
    </button>
  )
}
