import { Router } from 'express'
import { asyncHandler } from '../../common/asyncHandler.js'
import { badRequest } from '../../common/errors.js'
import { created, noContent, ok } from '../../common/response.js'
import { parse, parseId } from '../../common/validation.js'
import { prisma } from '../../db/prisma.js'
import {
  getUser,
  requireAuth,
  requireRole,
} from '../../middlewares/auth.js'
import {
  birthdayQuery,
  createEventBody,
  kstEndOfDay,
  kstStartOfDay,
  rangeQuery,
  updateEventBody,
} from './calendar.schema.js'
import {
  getEvent,
  listBirthdays,
  listEvents,
} from './calendar.service.js'

export const calendarRouter = Router()

calendarRouter.use('/calendar', requireAuth) // 캘린더는 전부 로그인 필요

// GET /calendar/events?from=2026-12-01&to=2026-12-31 — 알록 일정 (반복 일정은 회차별)
calendarRouter.get(
  '/calendar/events',
  asyncHandler(async (req, res) => {
    const { from, to } = parse(rangeQuery, req.query)
    ok(res, await listEvents(kstStartOfDay(from), kstEndOfDay(to)))
  }),
)

// GET /calendar/events/:eventId — 일정 원본 (수정 화면용)
calendarRouter.get(
  '/calendar/events/:eventId',
  asyncHandler(async (req, res) => {
    ok(res, await getEvent(parseId(req.params.eventId)))
  }),
)

// POST /calendar/events — 일정 추가 (관리자)
calendarRouter.post(
  '/calendar/events',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const data = parse(createEventBody, req.body)
    const e = await prisma.calendarEvent.create({
      data: { ...data, createdById: getUser(req).id },
    })
    created(res, await getEvent(e.id))
  }),
)

// PATCH /calendar/events/:eventId — 일정 수정 (관리자). 반복 일정은 전체 회차가 함께 바뀜
calendarRouter.patch(
  '/calendar/events/:eventId',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const eventId = parseId(req.params.eventId)
    const before = await getEvent(eventId)
    const data = parse(updateEventBody, req.body)

    // 한쪽만 보냈을 때도 저장될 값끼리 비교
    const startAt = data.startAt ?? before.startAt
    const endAt = data.endAt === undefined ? before.endAt : data.endAt
    if (endAt && endAt < startAt) {
      throw badRequest('endAt은 startAt보다 빠를 수 없습니다')
    }

    await prisma.calendarEvent.update({ where: { id: eventId }, data })
    ok(res, await getEvent(eventId))
  }),
)

// DELETE /calendar/events/:eventId — 일정 삭제 (관리자). 반복 일정은 전체 회차 삭제
calendarRouter.delete(
  '/calendar/events/:eventId',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const eventId = parseId(req.params.eventId)
    await getEvent(eventId)
    await prisma.calendarEvent.delete({ where: { id: eventId } })
    noContent(res)
  }),
)

// GET /calendar/birthdays?month=5 — 멤버 생일 (month 없으면 전체)
calendarRouter.get(
  '/calendar/birthdays',
  asyncHandler(async (req, res) => {
    const { month } = parse(birthdayQuery, req.query)
    ok(res, await listBirthdays(month))
  }),
)
