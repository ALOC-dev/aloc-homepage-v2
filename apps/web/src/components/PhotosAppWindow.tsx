import {
  ChevronLeft,
  Clock,
  Crop,
  Heart,
  History,
  Image as ImageIcon,
  Images,
  Info,
  Minus,
  PanelLeft,
  Plus,
  Search,
  Share,
  Sparkles,
  Wand2,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { useAlbum, useAlbums } from '../api'
import AuthImage from './AuthImage'
import TrafficLights from './TrafficLights'

/** 앨범 목록은 한 번에 최대 100개까지 받는다 (서버 size 최대값) */
const ALBUM_PAGE_SIZE = 100

const PINNED_ITEMS: { icon: LucideIcon; label: string }[] = [
  { icon: Heart, label: '즐겨찾기' },
  { icon: Clock, label: '최근 저장된 항목' },
  { icon: History, label: '이전 알록사진' },
  { icon: Sparkles, label: '현재 알록 사진' },
]

export default function PhotosAppWindow({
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
  const [sidebarOpen, setSidebarOpen] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= 640,
  )
  const [view, setView] = useState<'year' | 'month' | 'all'>('all')

  // 화면 흐름: 앨범 목록 → 앨범 사진 목록 → 사진 크게 보기
  const [selectedAlbumId, setSelectedAlbumId] = useState<number | null>(null)
  const [selectedPhotoId, setSelectedPhotoId] = useState<number | null>(null)

  const albumsQuery = useAlbums({ page: 1, size: ALBUM_PAGE_SIZE })
  const albums = albumsQuery.data?.data ?? []
  const albumQuery = useAlbum(selectedAlbumId ?? undefined)
  const album = selectedAlbumId !== null ? albumQuery.data : undefined
  const photos = album?.photos ?? []
  const selectedIndex = photos.findIndex((p) => p.id === selectedPhotoId)
  const selectedPhoto = selectedIndex >= 0 ? photos[selectedIndex] : undefined

  function openAlbum(albumId: number) {
    setSelectedPhotoId(null)
    setSelectedAlbumId(albumId)
  }

  return (
    <section
      aria-label='사진'
      className={`flex w-full flex-col overflow-hidden rounded-2xl bg-white shadow-[0_40px_80px_-24px_rgba(28,27,41,0.6)] transition-[height,max-width] duration-300 ease-out ${
        maximized
          ? 'h-[min(900px,90vh)] max-w-[1400px]'
          : 'h-[min(600px,80vh)] max-w-4xl'
      }`}
    >
      <header className='flex items-center gap-3 border-b border-black/5 px-4 py-2.5'>
        <TrafficLights
          onClose={onClose}
          onMinimize={onMinimize}
          onToggleMaximize={onToggleMaximize}
        />

        <button
          type='button'
          onClick={() => setSidebarOpen((v) => !v)}
          className='rounded-md p-1 text-muted hover:bg-black/5'
          aria-label='사이드바 토글'
        >
          <PanelLeft className='h-[18px] w-[18px]' strokeWidth={1.75} />
        </button>

        {selectedPhoto ? (
          <>
            <button
              type='button'
              onClick={() => setSelectedPhotoId(null)}
              className='rounded-md p-1 text-muted hover:bg-black/5'
              aria-label='뒤로'
            >
              <ChevronLeft className='h-5 w-5' strokeWidth={2} />
            </button>

            <div className='hidden items-center gap-1.5 text-muted sm:flex'>
              <Minus className='h-3.5 w-3.5' strokeWidth={2} />
              <input
                type='range'
                defaultValue={50}
                readOnly
                className='h-1 w-20 accent-[#0A84FF]'
              />
              <Plus className='h-3.5 w-3.5' strokeWidth={2} />
            </div>

            <div
              data-drag-handle
              className={`min-w-0 flex-1 touch-none py-1 text-center select-none ${
                maximized
                  ? 'cursor-default'
                  : 'cursor-grab active:cursor-grabbing'
              }`}
            >
              {/* 서버 사진에는 설명이 없어서 순번만 표시 (팀 결정) */}
              <p className='truncate text-sm font-semibold text-ink'>
                {selectedIndex + 1}/{photos.length}
              </p>
            </div>

            <div className='hidden items-center gap-3 text-muted md:flex'>
              <Info className='h-4 w-4' strokeWidth={1.75} />
              <Share className='h-4 w-4' strokeWidth={1.75} />
              <Heart className='h-4 w-4' strokeWidth={1.75} />
              <Crop className='h-4 w-4' strokeWidth={1.75} />
              <Wand2 className='h-4 w-4' strokeWidth={1.75} />
            </div>

            <button
              type='button'
              className='rounded-full bg-black/5 px-3 py-1 text-xs font-medium text-ink hover:bg-black/10'
            >
              편집
            </button>
          </>
        ) : (
          <>
            {selectedAlbumId !== null && (
              <button
                type='button'
                onClick={() => setSelectedAlbumId(null)}
                className='rounded-md p-1 text-muted hover:bg-black/5'
                aria-label='앨범 목록으로'
              >
                <ChevronLeft className='h-5 w-5' strokeWidth={2} />
              </button>
            )}

            <div
              data-drag-handle
              className={`min-w-0 flex-1 touch-none py-1 select-none ${
                maximized
                  ? 'cursor-default'
                  : 'cursor-grab active:cursor-grabbing'
              }`}
            >
              <p className='truncate font-display text-sm font-semibold text-ink'>
                {selectedAlbumId !== null ? (album?.title ?? '앨범') : '보관함'}
              </p>
              <p className='truncate text-[11px] text-muted'>
                {selectedAlbumId !== null
                  ? album
                    ? `사진 ${album.photos.length}장`
                    : ' '
                  : 'ALOC와 함께한 순간들'}
              </p>
            </div>

            <div className='hidden items-center gap-0.5 rounded-md bg-black/5 p-0.5 text-[11px] font-medium text-muted sm:flex'>
              <button
                type='button'
                onClick={() => setView('year')}
                className={`rounded px-2 py-1 transition-colors ${view === 'year' ? 'bg-white text-ink shadow-sm' : 'hover:text-ink'}`}
              >
                년
              </button>
              <button
                type='button'
                onClick={() => setView('month')}
                className={`rounded px-2 py-1 transition-colors ${view === 'month' ? 'bg-white text-ink shadow-sm' : 'hover:text-ink'}`}
              >
                월
              </button>
              <button
                type='button'
                onClick={() => setView('all')}
                className={`rounded px-2 py-1 transition-colors ${view === 'all' ? 'bg-white text-ink shadow-sm' : 'hover:text-ink'}`}
              >
                모든 사진
              </button>
            </div>

            <div className='hidden items-center gap-2.5 text-muted md:flex'>
              <Info className='h-4 w-4' strokeWidth={1.75} />
              <Share className='h-4 w-4' strokeWidth={1.75} />
              <Heart className='h-4 w-4' strokeWidth={1.75} />
            </div>

            <div className='flex items-center gap-1.5 rounded-md bg-black/5 px-2 py-1 text-muted'>
              <Search className='h-3.5 w-3.5' strokeWidth={2} />
              <input
                placeholder='검색'
                className='w-20 bg-transparent text-xs text-ink placeholder:text-muted focus:outline-none'
              />
            </div>
          </>
        )}
      </header>

      <div className='flex min-h-0 flex-1'>
        {sidebarOpen && (
          <nav className='flex w-44 shrink-0 flex-col gap-4 overflow-y-auto border-r border-black/5 bg-black/[0.03] px-3 pt-3 pb-4 sm:w-52'>
            <div>
              <ul className='flex flex-col gap-0.5'>
                <li>
                  <span className='flex w-full items-center gap-2 rounded-md bg-[#0A84FF] px-2 py-1.5 text-left text-[13px] text-white'>
                    <Images className='h-[15px] w-[15px]' strokeWidth={2} />
                    보관함
                  </span>
                </li>
                <li>
                  <span className='flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] text-ink hover:bg-black/5'>
                    <ImageIcon className='h-[15px] w-[15px]' strokeWidth={2} />
                    모음
                  </span>
                </li>
              </ul>
            </div>

            <SidebarGroup label='고정됨' items={PINNED_ITEMS} />
          </nav>
        )}

        <div className='flex min-h-0 flex-1 flex-col overflow-y-auto'>
          {selectedPhoto ? (
            // 사진 크게 보기
            <div className='flex min-h-0 flex-1 items-center justify-center bg-black/[0.03] p-5'>
              <AuthImage
                key={selectedPhoto.id}
                url={selectedPhoto.url}
                alt={`사진 ${selectedIndex + 1}`}
                className='max-h-full max-w-full rounded-lg object-contain shadow-[0_20px_40px_-12px_rgba(28,27,41,0.4)]'
              />
            </div>
          ) : selectedAlbumId !== null ? (
            // 앨범 안 사진 목록
            <div className='p-5'>
              {albumQuery.isPending ? (
                <StatusText>불러오는 중…</StatusText>
              ) : albumQuery.isError ? (
                <StatusText>앨범을 불러오지 못했어요.</StatusText>
              ) : photos.length === 0 ? (
                <StatusText>이 앨범에는 아직 사진이 없어요.</StatusText>
              ) : (
                <div className='grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-2'>
                  {photos.map((photo, i) => (
                    <button
                      key={photo.id}
                      type='button'
                      onClick={() => setSelectedPhotoId(photo.id)}
                      className='group relative aspect-square cursor-pointer overflow-hidden rounded-lg bg-ink'
                      aria-label={`사진 ${i + 1} 크게 보기`}
                    >
                      <AuthImage
                        url={photo.url}
                        className='h-full w-full object-cover transition-transform duration-300 group-hover:scale-110'
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            // 앨범 목록
            <div className='p-5'>
              <p className='mb-3 text-sm font-semibold text-ink'>앨범</p>
              {albumsQuery.isPending ? (
                <StatusText>불러오는 중…</StatusText>
              ) : albumsQuery.isError ? (
                <StatusText>앨범 목록을 불러오지 못했어요.</StatusText>
              ) : albums.length === 0 ? (
                <StatusText>아직 앨범이 없어요.</StatusText>
              ) : (
                <div className='grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-x-3 gap-y-4'>
                  {albums.map((a) => (
                    <button
                      key={a.id}
                      type='button'
                      onClick={() => openAlbum(a.id)}
                      className='group flex cursor-pointer flex-col gap-1.5 text-left'
                    >
                      <div className='relative aspect-square overflow-hidden rounded-lg bg-black/5'>
                        {a.coverUrl ? (
                          <AuthImage
                            url={a.coverUrl}
                            alt={a.title}
                            className='h-full w-full object-cover transition-transform duration-300 group-hover:scale-110'
                          />
                        ) : (
                          <div className='flex h-full w-full items-center justify-center text-muted'>
                            <ImageIcon className='h-8 w-8' strokeWidth={1.5} />
                          </div>
                        )}
                      </div>
                      <div className='min-w-0 px-0.5'>
                        <p className='truncate text-[13px] font-medium text-ink'>
                          {a.title}
                        </p>
                        <p className='text-[11px] text-muted'>
                          {a.photoCount}장
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

function StatusText({ children }: { children: string }) {
  return <p className='text-sm text-muted'>{children}</p>
}

function SidebarGroup({
  label,
  items,
}: {
  label: string
  items: { icon: LucideIcon; label: string }[]
}) {
  return (
    <div>
      <p className='px-2 text-[11px] font-medium text-muted'>{label}</p>
      <ul className='mt-1 flex flex-col gap-0.5'>
        {items.map((item) => (
          <li key={item.label}>
            <span className='flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] text-ink hover:bg-black/5'>
              <item.icon
                className='h-[15px] w-[15px] text-muted'
                strokeWidth={2}
              />
              {item.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
