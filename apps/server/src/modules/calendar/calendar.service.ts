import { Prisma } from '../../generated/prisma/client.js'
import { notFound } from '../../common/errors.js'
import { prisma } from '../../db/prisma.js'
import { formatBirthday } from '../members/members.service.js'

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

type EventRow = Pick<
  Prisma.CalendarEventGetPayload<object>,
  | 'id'
  | 'title'
  | 'description'
  | 'location'
  | 'startAt'
  | 'endAt'
  | 'allDay'
  | 'repeat'
  | 'repeatUntil'
>

/**
 * 일정 하나를 [rangeStart, rangeEnd] 안에 걸치는 회차들로 펼친다.
 * WEEKLY는 startAt에서 7일씩 더한 시각 (한국은 서머타임이 없어 그대로 더해도 됨).
 * 회차가 기간에 "걸치기만" 해도 포함 (예: 전날 시작해 오늘 끝나는 일정).
 */
export const expandOccurrences = (
  e: EventRow,
  rangeStart: Date,
  rangeEnd: Date,
): { startAt: Date; endAt: Date | null }[] => {
  const start = e.startAt.getTime()
  const duration = e.endAt ? e.endAt.getTime() - start : 0
  const overlaps = (s: number) =>
    s <= rangeEnd.getTime() && s + duration >= rangeStart.getTime()
  const toOccurrence = (s: number) => ({
    startAt: new Date(s),
    endAt: e.endAt ? new Date(s + duration) : null,
  })

  if (e.repeat === 'NONE') {
    return overlaps(start) ? [toOccurrence(start)] : []
  }

  const last = Math.min(
    rangeEnd.getTime(),
    e.repeatUntil ? e.repeatUntil.getTime() : Infinity,
  )
  // 기간 시작에 걸치는 첫 회차부터 계산 (앞 회차를 하나씩 세지 않음)
  const firstIndex = Math.max(
    0,
    Math.ceil((rangeStart.getTime() - duration - start) / WEEK_MS),
  )
  const result = []
  for (let s = start + firstIndex * WEEK_MS; s <= last; s += WEEK_MS) {
    if (overlaps(s)) result.push(toOccurrence(s))
  }
  return result
}

const toEventDto = (e: EventRow) => ({
  eventId: e.id,
  title: e.title,
  description: e.description,
  location: e.location,
  allDay: e.allDay,
  repeat: e.repeat === 'WEEKLY' ? ('weekly' as const) : ('none' as const),
  repeatUntil: e.repeatUntil,
})

/** 기간 안의 알록 일정 (반복 일정은 회차마다 한 줄씩), 시작 시각 순 */
export const listEvents = async (rangeStart: Date, rangeEnd: Date) => {
  const rows = await prisma.calendarEvent.findMany({
    where: {
      startAt: { lte: rangeEnd },
      OR: [
        {
          repeat: 'WEEKLY',
          OR: [{ repeatUntil: null }, { repeatUntil: { gte: rangeStart } }],
        },
        {
          repeat: 'NONE',
          OR: [
            { endAt: { gte: rangeStart } },
            { endAt: null, startAt: { gte: rangeStart } },
          ],
        },
      ],
    },
    orderBy: { startAt: 'asc' },
  })

  return rows
    .flatMap((e) =>
      expandOccurrences(e, rangeStart, rangeEnd).map((o) => ({
        ...toEventDto(e),
        ...o,
      })),
    )
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime())
}

/** 일정 원본 (반복 규칙 포함) */
export const getEvent = async (eventId: number) => {
  const e = await prisma.calendarEvent.findUnique({ where: { id: eventId } })
  if (!e) throw notFound('일정')
  return { ...toEventDto(e), startAt: e.startAt, endAt: e.endAt }
}

/** 생일이 등록된 멤버 (탈퇴 제외), 월·일 순 */
export const listBirthdays = async (month?: number) => {
  const rows = await prisma.user.findMany({
    where: {
      deletedAt: null,
      birthMonth: month ?? { not: null },
      birthDay: { not: null },
    },
    select: {
      id: true,
      name: true,
      generation: true,
      birthMonth: true,
      birthDay: true,
    },
    orderBy: [{ birthMonth: 'asc' }, { birthDay: 'asc' }, { name: 'asc' }],
  })
  return rows.map((u) => ({
    userId: u.id,
    name: u.name,
    generation: u.generation,
    birthday: formatBirthday(u.birthMonth, u.birthDay),
    month: u.birthMonth as number,
    day: u.birthDay as number,
  }))
}
