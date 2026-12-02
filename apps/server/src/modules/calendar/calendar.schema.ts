import { z } from 'zod'

/** 한국 시간 기준 날짜 문자열 "YYYY-MM-DD" */
const ymd = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, '날짜는 YYYY-MM-DD 형식이어야 합니다')
  .refine(
    (v) => {
      // 2026-02-30 처럼 넘치는 날짜를 막기 위해 다시 문자열로 만들어 비교
      const d = new Date(`${v}T00:00:00Z`)
      return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v
    },
    { message: '없는 날짜입니다' },
  )

/** "YYYY-MM-DD"의 한국 시간 00:00 */
export const kstStartOfDay = (d: string) => new Date(`${d}T00:00:00+09:00`)
/** "YYYY-MM-DD"의 한국 시간 23:59:59.999 */
export const kstEndOfDay = (d: string) => new Date(`${d}T23:59:59.999+09:00`)

const MAX_RANGE_DAYS = 400

/** 조회 기간 필드 (Swagger 문서용 — refine 없는 순수 object) */
export const rangeQueryFields = z.object({ from: ymd, to: ymd })

/** 조회 기간 (양 끝 포함). 월 화면이면 그 달 1일~말일, 앞뒤 칸까지 보이면 그 범위 */
export const rangeQuery = rangeQueryFields
  .refine(({ from, to }) => from <= to, {
    message: 'from은 to보다 늦을 수 없습니다',
    path: ['from'],
  })
  .refine(
    ({ from, to }) =>
      kstStartOfDay(to).getTime() - kstStartOfDay(from).getTime() <=
      MAX_RANGE_DAYS * 24 * 60 * 60 * 1000,
    { message: `조회 기간은 최대 ${MAX_RANGE_DAYS}일입니다`, path: ['to'] },
  )

export const birthdayQuery = z.object({
  month: z.coerce.number().int().min(1).max(12).optional(),
})

const repeat = z
  .enum(['none', 'weekly'])
  .transform((v): 'NONE' | 'WEEKLY' => (v === 'weekly' ? 'WEEKLY' : 'NONE'))

/** 반복 종료일 "YYYY-MM-DD"(포함) → 그날 한국 시간 23:59:59.999 */
const repeatUntil = ymd.transform(kstEndOfDay)

const eventFields = {
  title: z.string().trim().min(1).max(100),
  description: z.string().max(2000),
  location: z.string().trim().max(200).nullable(),
  /** ISO 8601. 시간대를 붙여 보내세요 (예: 2026-12-03T19:00:00+09:00) */
  startAt: z.coerce.date(),
  endAt: z.coerce.date().nullable(),
  allDay: z.boolean(),
  repeat,
  repeatUntil: repeatUntil.nullable(),
}

const endNotBeforeStart = (v: { startAt?: Date; endAt?: Date | null }) =>
  !v.startAt || !v.endAt || v.endAt >= v.startAt
const endNotBeforeStartMessage = {
  message: 'endAt은 startAt보다 빠를 수 없습니다',
  path: ['endAt'],
}

export const createEventBody = z
  .object({
    ...eventFields,
    description: eventFields.description.default(''),
    location: eventFields.location.optional(),
    endAt: eventFields.endAt.optional(),
    allDay: eventFields.allDay.default(false),
    repeat: repeat.default('none'),
    repeatUntil: eventFields.repeatUntil.optional(),
  })
  .refine(endNotBeforeStart, endNotBeforeStartMessage)

/** 보낸 필드만 수정 */
export const updateEventBody = z
  .object(eventFields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, {
    message: '수정할 필드가 없습니다',
  })
  .refine(endNotBeforeStart, endNotBeforeStartMessage)
