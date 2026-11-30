import { X } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import type { MemberDetail } from '../api'

/** 서버 규칙과 같게 맞춘다 (PATCH /members/me 문서) */
const BIO_MAX = 500
const COMPETITION_MAX_COUNT = 30
const COMPETITION_MAX_LENGTH = 200

/**
 * 내 프로필 편집 화면 (맥 연락처 앱의 편집 방식).
 * 프로필 창 오른쪽 상세 자리에 그대로 들어간다.
 */
export default function ProfileEditForm({
  member,
  avatar,
  onCancel,
  onDone,
}: {
  member: MemberDetail
  /** 프로필 창의 Avatar를 그대로 받아서 보여준다 */
  avatar: ReactNode
  onCancel: () => void
  onDone: () => void
}) {
  const [bio, setBio] = useState(member.bio)
  const [githubUrl, setGithubUrl] = useState(member.githubUrl ?? '')
  const [discordUrl, setDiscordUrl] = useState(member.discordUrl ?? '')
  const [competitions, setCompetitions] = useState(member.competitions)
  const [newCompetition, setNewCompetition] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  function addCompetition() {
    const title = newCompetition.trim()
    if (!title || competitions.length >= COMPETITION_MAX_COUNT) return
    setCompetitions((list) => [...list, title])
    setNewCompetition('')
  }

  function removeCompetition(index: number) {
    setCompetitions((list) => list.filter((_, i) => i !== index))
  }

  // TODO: 다음 단계에서 입력값 검사 + 저장(PATCH /members/me) 연결
  function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    onDone()
  }

  return (
    <form
      onSubmit={handleSubmit}
      className='mx-auto flex max-w-xl flex-col gap-6'
      noValidate
    >
      {/* 사진 + 이름 */}
      <div className='flex items-center gap-5'>
        {avatar}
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
            {/* TODO: 다음 단계에서 사진 올리기(PUT /members/me/photo) 연결 */}
            <input
              ref={fileInputRef}
              type='file'
              accept='image/jpeg,image/png,image/webp'
              className='hidden'
            />
            <SmallButton onClick={() => fileInputRef.current?.click()}>
              사진 변경
            </SmallButton>
            {/* TODO: 다음 단계에서 사진 삭제(DELETE /members/me/photo) 연결 */}
            {member.photoUrl && <SmallButton>사진 삭제</SmallButton>}
          </div>
        </div>

        <div className='flex shrink-0 gap-2 self-start'>
          <button
            type='button'
            onClick={onCancel}
            className='rounded-md bg-black/5 px-3 py-1 text-xs font-medium text-ink hover:bg-black/10'
          >
            취소
          </button>
          <button
            type='submit'
            className='rounded-md bg-[#0A84FF] px-3 py-1 text-xs font-medium text-white hover:bg-[#0A84FF]/90'
          >
            완료
          </button>
        </div>
      </div>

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
  children,
}: {
  onClick?: () => void
  children: ReactNode
}) {
  return (
    <button
      type='button'
      onClick={onClick}
      className='shrink-0 rounded-md bg-black/5 px-2.5 py-1 text-xs font-medium text-ink hover:bg-black/10'
    >
      {children}
    </button>
  )
}
