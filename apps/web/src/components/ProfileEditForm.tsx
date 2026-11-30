import { X } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import {
  isApiError,
  useDeleteMyPhoto,
  useUpdateMyProfile,
  useUploadMyPhoto,
  type MemberDetail,
} from '../api'

/** 서버가 받는 사진 형식 */
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** 서버 규칙과 같게 맞춘다 (PATCH /members/me 문서) */
const BIO_MAX = 500
const COMPETITION_MAX_COUNT = 30
const COMPETITION_MAX_LENGTH = 200

/** http(s) 주소면 URL 객체, 아니면 null */
function parseHttpUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null
  } catch {
    return null
  }
}

/** 입력값 검사. 문제가 없으면 null (빈 링크는 '삭제'라서 통과) */
function validate(githubUrl: string, discordUrl: string) {
  if (githubUrl) {
    const url = parseHttpUrl(githubUrl)
    if (!url || !['github.com', 'www.github.com'].includes(url.hostname))
      return '깃허브는 https://github.com/아이디 형식으로 입력해 주세요.'
  }
  if (discordUrl && !parseHttpUrl(discordUrl))
    return '디스코드는 https://로 시작하는 주소로 입력해 주세요.'
  return null
}

/**
 * 내 프로필 편집 화면 (맥 연락처 앱의 편집 방식).
 * 프로필 창 오른쪽 상세 자리에 그대로 들어간다.
 */
export default function ProfileEditForm({
  member,
  avatar,
  avatarWithoutPhoto,
  onCancel,
  onDone,
}: {
  member: MemberDetail
  /** 프로필 창의 Avatar를 그대로 받아서 보여준다 */
  avatar: ReactNode
  /** 사진을 지웠을 때 미리보기 (이름 첫 글자 원) */
  avatarWithoutPhoto: ReactNode
  onCancel: () => void
  onDone: () => void
}) {
  const [bio, setBio] = useState(member.bio)
  const [githubUrl, setGithubUrl] = useState(member.githubUrl ?? '')
  const [discordUrl, setDiscordUrl] = useState(member.discordUrl ?? '')
  const [competitions, setCompetitions] = useState(member.competitions)
  const [newCompetition, setNewCompetition] = useState('')
  const [error, setError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const updateProfile = useUpdateMyProfile()
  const uploadPhoto = useUploadMyPhoto()
  const deletePhoto = useDeleteMyPhoto()
  const saving =
    updateProfile.isPending || uploadPhoto.isPending || deletePhoto.isPending

  // 사진은 '완료'를 누를 때 같이 저장한다 (팀 결정). 그 전까지는 미리보기만 바꾼다
  // newPhoto: 새로 고른 사진 파일과 미리보기 주소(blob:...)
  const [newPhoto, setNewPhoto] = useState<{ file: File; url: string } | null>(
    null,
  )
  const [removePhoto, setRemovePhoto] = useState(false)

  // 미리보기 주소는 메모리를 쓰므로 바꿀 때·화면을 닫을 때 해제한다
  const previewUrlRef = useRef<string | null>(null)
  function replaceNewPhoto(next: { file: File; url: string } | null) {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    previewUrlRef.current = next?.url ?? null
    setNewPhoto(next)
  }
  useEffect(
    () => () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    },
    [],
  )

  const hasPhoto =
    newPhoto !== null || (member.photoUrl !== null && !removePhoto)

  function handlePickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // 같은 파일을 다시 골라도 동작하도록
    if (!file) return
    if (!PHOTO_TYPES.includes(file.type)) {
      setError('사진은 jpg, png, webp 파일만 올릴 수 있어요.')
      return
    }
    setError('')
    replaceNewPhoto({ file, url: URL.createObjectURL(file) })
    setRemovePhoto(false)
  }

  function handleRemovePhoto() {
    replaceNewPhoto(null)
    // 원래 사진이 있었으면 저장할 때 서버에서도 지운다
    setRemovePhoto(member.photoUrl !== null)
  }

  function addCompetition() {
    const title = newCompetition.trim()
    if (!title || competitions.length >= COMPETITION_MAX_COUNT) return
    setCompetitions((list) => [...list, title])
    setNewCompetition('')
  }

  function removeCompetition(index: number) {
    setCompetitions((list) => list.filter((_, i) => i !== index))
  }

  async function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (saving) return

    const github = githubUrl.trim()
    const discord = discordUrl.trim()
    const invalid = validate(github, discord)
    if (invalid) {
      setError(invalid)
      return
    }

    // 대회 입력칸에 적어만 두고 '추가'를 안 눌렀으면 같이 저장한다
    const pending = newCompetition.trim()
    const allCompetitions =
      pending && competitions.length < COMPETITION_MAX_COUNT
        ? [...competitions, pending]
        : competitions

    setError('')
    try {
      // 사진 먼저 저장. 실패하면 아래 프로필 저장은 하지 않는다
      if (newPhoto) await uploadPhoto.mutateAsync({ photo: newPhoto.file })
      else if (removePhoto) await deletePhoto.mutateAsync()

      await updateProfile.mutateAsync({
        bio,
        // 빈 칸이면 null을 보내서 링크 삭제
        githubUrl: github || null,
        discordUrl: discord || null,
        competitions: allCompetitions,
      })
      onDone() // 저장 후 목록·상세·내 정보가 새로 불러와진다
    } catch (err) {
      if (!isApiError(err)) setError('알 수 없는 오류가 발생했어요.')
      else if (err.code === 'NETWORK_ERROR')
        setError('서버에 연결할 수 없어요.')
      else setError(err.message) // 서버 메시지는 한글로 온다
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className='mx-auto flex max-w-xl flex-col gap-6'
      noValidate
    >
      {/* 사진 + 이름 */}
      <div className='flex items-center gap-5'>
        {newPhoto ? (
          <img
            src={newPhoto.url}
            alt='새 프로필 사진 미리보기'
            className='h-24 w-24 shrink-0 rounded-full object-cover'
          />
        ) : removePhoto ? (
          avatarWithoutPhoto
        ) : (
          avatar
        )}
        <div className='flex min-w-0 flex-1 flex-col gap-2'>
          <div>
            <h2 className='font-display text-2xl font-bold text-ink'>
              {member.name}
            </h2>
            <p className='text-sm text-muted'>
              ALOC {member.generation ?? 0}기
            </p>
          </div>
          <div className='flex gap-2'>
            <input
              ref={fileInputRef}
              type='file'
              accept={PHOTO_TYPES.join(',')}
              onChange={handlePickPhoto}
              className='hidden'
            />
            <SmallButton
              onClick={() => fileInputRef.current?.click()}
              disabled={saving}
            >
              사진 변경
            </SmallButton>
            {hasPhoto && (
              <SmallButton onClick={handleRemovePhoto} disabled={saving}>
                사진 삭제
              </SmallButton>
            )}
          </div>
        </div>

        <div className='flex shrink-0 gap-2 self-start'>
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
      </div>

      {error && (
        <p
          role='alert'
          className='-mt-2 rounded-md bg-[#FF3B30]/10 px-3 py-2 text-sm text-[#FF3B30]'
        >
          {error}
        </p>
      )}

      {/* 입력칸 (왼쪽 라벨, 오른쪽 입력) */}
      <div className='flex flex-col divide-y divide-black/5 border-t border-black/5'>
        <EditRow label='소개' htmlFor='profile-bio'>
          <textarea
            id='profile-bio'
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={4}
            maxLength={BIO_MAX}
            placeholder='자기소개를 적어 주세요.'
            className={`${inputClass} resize-none`}
          />
          <p className='mt-1 text-right text-[11px] text-muted'>
            {bio.length}/{BIO_MAX}
          </p>
        </EditRow>

        <EditRow label='깃허브' htmlFor='profile-github'>
          <input
            id='profile-github'
            type='url'
            value={githubUrl}
            onChange={(e) => setGithubUrl(e.target.value)}
            placeholder='https://github.com/아이디'
            className={inputClass}
          />
        </EditRow>

        <EditRow label='디스코드' htmlFor='profile-discord'>
          <input
            id='profile-discord'
            type='url'
            value={discordUrl}
            onChange={(e) => setDiscordUrl(e.target.value)}
            placeholder='https://discord.com/users/...'
            className={inputClass}
          />
        </EditRow>

        <EditRow label='대회' htmlFor='profile-competition'>
          {competitions.length > 0 && (
            <div className='mb-2 flex flex-wrap gap-1.5'>
              {competitions.map((competition, i) => (
                <span
                  key={`${i}-${competition}`}
                  className='flex items-center gap-1 rounded-full bg-[#BF5AF2]/10 py-1 pr-1 pl-2.5 text-xs font-medium text-[#BF5AF2]'
                >
                  {competition}
                  <button
                    type='button'
                    onClick={() => removeCompetition(i)}
                    className='rounded-full p-0.5 hover:bg-[#BF5AF2]/20'
                    aria-label={`${competition} 삭제`}
                  >
                    <X className='h-3 w-3' strokeWidth={2.5} />
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className='flex gap-2'>
            <input
              id='profile-competition'
              value={newCompetition}
              onChange={(e) => setNewCompetition(e.target.value)}
              onKeyDown={(e) => {
                // Enter로 추가 (한글 조합 중 Enter는 무시)
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  addCompetition()
                }
              }}
              maxLength={COMPETITION_MAX_LENGTH}
              placeholder='대회·수상 이력 (Enter로 추가)'
              disabled={competitions.length >= COMPETITION_MAX_COUNT}
              className={inputClass}
            />
            <SmallButton onClick={addCompetition}>추가</SmallButton>
          </div>
        </EditRow>
      </div>
    </form>
  )
}

const inputClass =
  'w-full rounded-md border border-black/10 bg-white px-2.5 py-1.5 text-sm text-ink placeholder:text-muted focus:border-[#0A84FF] focus:ring-2 focus:ring-[#0A84FF]/20 focus:outline-none disabled:bg-black/5'

function EditRow({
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

function SmallButton({
  onClick,
  disabled,
  children,
}: {
  onClick?: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type='button'
      onClick={onClick}
      disabled={disabled}
      className='shrink-0 rounded-md bg-black/5 px-2.5 py-1 text-xs font-medium text-ink hover:bg-black/10 disabled:opacity-50'
    >
      {children}
    </button>
  )
}
