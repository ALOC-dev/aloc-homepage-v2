import { z } from 'zod'
import {
  birthdayQuery,
  createEventBody,
  rangeQueryFields,
  updateEventBody,
} from '../../modules/calendar/calendar.schema.js'
import {
  auth,
  errors,
  idParams,
  json,
  noContent,
  ok,
  registry,
} from '../registry.js'
import { Birthday, CalendarEvent, CalendarOccurrence } from '../schemas.js'

const tags = ['캘린더']
const event = idParams('eventId')
const common = { 401: errors[401] }
const adminErrors = {
  400: errors[400],
  401: errors[401],
  403: errors[403],
  404: errors[404],
}

registry.registerPath({
  method: 'get',
  path: '/calendar/events',
  tags,
  summary: '알록 일정 조회',
  description: [
    'from~to(YYYY-MM-DD, 한국 시간, 양 끝 포함, 최대 400일) 사이의 일정.',
    '매주 반복 일정은 기간 안의 회차마다 한 줄씩 나오며 startAt·endAt이 그 회차의 시각입니다. 같은 일정의 회차들은 eventId가 같습니다.',
    '월 화면이면 보이는 칸 전체(앞뒤 달 칸 포함)를 from~to로 보내면 됩니다.',
  ].join('\n'),
  security: auth,
  request: { query: rangeQueryFields },
  responses: {
    200: ok(z.array(CalendarOccurrence)),
    400: errors[400],
    ...common,
  },
})

registry.registerPath({
  method: 'get',
  path: '/calendar/events/{eventId}',
  tags,
  summary: '일정 상세 (원본)',
  description: '반복 규칙이 담긴 원본 일정. startAt·endAt은 첫 회차 기준.',
  security: auth,
  request: { params: event },
  responses: { 200: ok(CalendarEvent), 404: errors[404], ...common },
})

registry.registerPath({
  method: 'post',
  path: '/calendar/events',
  tags,
  summary: '일정 추가 (관리자)',
  description: [
    'startAt·endAt은 시간대를 붙인 ISO 8601로 보내세요 (예: 2026-12-03T19:00:00+09:00).',
    'repeat: none | weekly. weekly면 startAt의 요일·시각으로 매주 반복하고, repeatUntil(YYYY-MM-DD, 포함)까지 반복합니다. repeatUntil이 없으면 계속 반복.',
    '하루 종일 일정은 allDay: true, startAt은 그날 00:00(+09:00).',
  ].join('\n'),
  security: auth,
  request: {
    body: json(
      createEventBody.openapi({
        example: {
          title: '알록 정기 모임',
          location: '21세기관 301호',
          startAt: new Date('2026-12-03T19:00:00+09:00'),
          endAt: new Date('2026-12-03T21:00:00+09:00'),
          repeat: 'weekly',
          repeatUntil: '2027-02-25',
        },
      }),
    ),
  },
  responses: { 201: ok(CalendarEvent, '생성됨'), ...adminErrors },
})

registry.registerPath({
  method: 'patch',
  path: '/calendar/events/{eventId}',
  tags,
  summary: '일정 수정 (관리자)',
  description:
    '보낸 필드만 수정. 반복 일정은 모든 회차가 함께 바뀝니다. location·endAt·repeatUntil은 null로 지울 수 있습니다.',
  security: auth,
  request: { params: event, body: json(updateEventBody) },
  responses: { 200: ok(CalendarEvent), ...adminErrors },
})

registry.registerPath({
  method: 'delete',
  path: '/calendar/events/{eventId}',
  tags,
  summary: '일정 삭제 (관리자)',
  description: '반복 일정은 모든 회차가 삭제됩니다.',
  security: auth,
  request: { params: event },
  responses: {
    204: noContent,
    401: errors[401],
    403: errors[403],
    404: errors[404],
  },
})

registry.registerPath({
  method: 'get',
  path: '/calendar/birthdays',
  tags,
  summary: '멤버 생일 목록',
  description: [
    '생일을 등록한 멤버(탈퇴 제외)를 월·일 순으로. month(1~12)를 주면 그 달만.',
    '생일은 각자 PATCH /members/me 에서 birthday: "MM-DD" 로 등록합니다 (연도 없음).',
  ].join('\n'),
  security: auth,
  request: { query: birthdayQuery },
  responses: { 200: ok(z.array(Birthday)), 400: errors[400], ...common },
})
