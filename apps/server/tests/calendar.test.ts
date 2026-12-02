import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../src/db/prisma.js'
import { expandOccurrences } from '../src/modules/calendar/calendar.service.js'
import { api, bearer, createUser, login, resetDb } from './helpers.js'

beforeEach(resetDb)
afterAll(() => prisma.$disconnect())

const kst = (s: string) => new Date(`${s}+09:00`)

describe('반복 일정 펼치기 (DB 없이)', () => {
  const weekly = {
    id: 1,
    title: '알록',
    description: '',
    location: null,
    startAt: kst('2026-12-03T19:00:00'), // 목요일
    endAt: kst('2026-12-03T21:00:00'),
    allDay: false,
    repeat: 'WEEKLY' as const,
    repeatUntil: null,
  }

  it('12월 한 달이면 목요일 5번 (3, 10, 17, 24, 31일)', () => {
    const list = expandOccurrences(
      weekly,
      kst('2026-12-01T00:00:00'),
      kst('2026-12-31T23:59:59.999'),
    )
    expect(list.map((o) => o.startAt.toISOString())).toEqual([
      '2026-12-03T10:00:00.000Z',
      '2026-12-10T10:00:00.000Z',
      '2026-12-17T10:00:00.000Z',
      '2026-12-24T10:00:00.000Z',
      '2026-12-31T10:00:00.000Z',
    ])
    expect(list[0].endAt?.toISOString()).toBe('2026-12-03T12:00:00.000Z')
  })

  it('시작 전 기간이면 없음, repeatUntil 이후는 안 나옴', () => {
    expect(
      expandOccurrences(
        weekly,
        kst('2026-11-01T00:00:00'),
        kst('2026-11-30T23:59:59.999'),
      ),
    ).toEqual([])
    const until = { ...weekly, repeatUntil: kst('2026-12-17T23:59:59.999') }
    expect(
      expandOccurrences(
        until,
        kst('2026-12-01T00:00:00'),
        kst('2026-12-31T23:59:59.999'),
      ),
    ).toHaveLength(3)
  })

  it('기간 시작에 걸쳐 있는 회차도 포함', () => {
    const list = expandOccurrences(
      weekly,
      kst('2026-12-10T20:00:00'),
      kst('2026-12-10T23:59:59.999'),
    )
    expect(list).toHaveLength(1)
  })
})

describe('캘린더 API', () => {
  const setup = async () => {
    await createUser({ loginId: 'admin', role: 'ADMIN' })
    await createUser({ loginId: 'u1' })
    return { admin: await login('admin'), user: await login('u1') }
  }

  it('관리자가 매주 반복 일정을 만들면 기간 안 회차마다 조회된다', async () => {
    const { admin, user } = await setup()

    const created = await api()
      .post('/calendar/events')
      .set(bearer(admin.accessToken))
      .send({
        title: '알록 정기 모임',
        startAt: '2026-12-03T19:00:00+09:00',
        endAt: '2026-12-03T21:00:00+09:00',
        repeat: 'weekly',
        repeatUntil: '2026-12-24',
      })
    expect(created.status).toBe(201)
    expect(created.body.data).toMatchObject({
      title: '알록 정기 모임',
      repeat: 'weekly',
      location: null,
    })

    const res = await api()
      .get('/calendar/events?from=2026-11-29&to=2027-01-09')
      .set(bearer(user.accessToken))
    expect(res.status).toBe(200)
    expect(res.body.data).toHaveLength(4) // 12/3, 10, 17, 24
    expect(res.body.data[0]).toMatchObject({
      eventId: created.body.data.eventId,
      startAt: '2026-12-03T10:00:00.000Z',
      endAt: '2026-12-03T12:00:00.000Z',
    })
  })

  it('한 번짜리 일정은 기간에 걸칠 때만 나온다', async () => {
    const { admin, user } = await setup()
    await api()
      .post('/calendar/events')
      .set(bearer(admin.accessToken))
      .send({
        title: '종강 파티',
        startAt: '2026-12-19T00:00:00+09:00',
        allDay: true,
      })

    const dec = await api()
      .get('/calendar/events?from=2026-12-01&to=2026-12-31')
      .set(bearer(user.accessToken))
    expect(dec.body.data).toHaveLength(1)
    expect(dec.body.data[0]).toMatchObject({ allDay: true, endAt: null })

    const jan = await api()
      .get('/calendar/events?from=2027-01-01&to=2027-01-31')
      .set(bearer(user.accessToken))
    expect(jan.body.data).toHaveLength(0)
  })

  it('일반 회원은 일정 추가·수정·삭제 불가, 로그인 없이는 조회 불가', async () => {
    const { admin, user } = await setup()
    const e = await api()
      .post('/calendar/events')
      .set(bearer(admin.accessToken))
      .send({ title: 'x', startAt: '2026-12-03T19:00:00+09:00' })
    const id = e.body.data.eventId

    expect(
      (
        await api()
          .post('/calendar/events')
          .set(bearer(user.accessToken))
          .send({ title: 'x', startAt: '2026-12-03T19:00:00+09:00' })
      ).status,
    ).toBe(403)
    expect(
      (
        await api()
          .patch(`/calendar/events/${id}`)
          .set(bearer(user.accessToken))
          .send({ title: 'y' })
      ).status,
    ).toBe(403)
    expect(
      (await api().delete(`/calendar/events/${id}`).set(bearer(user.accessToken)))
        .status,
    ).toBe(403)
    expect(
      (await api().get('/calendar/events?from=2026-12-01&to=2026-12-31'))
        .status,
    ).toBe(401)
  })

  it('수정·삭제, 잘못된 값은 400', async () => {
    const { admin } = await setup()
    const e = await api()
      .post('/calendar/events')
      .set(bearer(admin.accessToken))
      .send({
        title: 'x',
        startAt: '2026-12-03T19:00:00+09:00',
        endAt: '2026-12-03T21:00:00+09:00',
      })
    const id = e.body.data.eventId
    const patch = (body: object) =>
      api()
        .patch(`/calendar/events/${id}`)
        .set(bearer(admin.accessToken))
        .send(body)

    expect((await patch({ location: '동아리방' })).body.data.location).toBe(
      '동아리방',
    )
    // 저장된 startAt(19시)보다 이른 endAt만 보내도 400
    expect((await patch({ endAt: '2026-12-03T18:00:00+09:00' })).status).toBe(
      400,
    )
    expect(
      (
        await api()
          .get('/calendar/events?from=2026-12-31&to=2026-12-01')
          .set(bearer(admin.accessToken))
      ).status,
    ).toBe(400)
    expect(
      (
        await api()
          .get('/calendar/events?from=2026-02-30&to=2026-03-01')
          .set(bearer(admin.accessToken))
      ).status,
    ).toBe(400)

    expect(
      (
        await api()
          .delete(`/calendar/events/${id}`)
          .set(bearer(admin.accessToken))
      ).status,
    ).toBe(204)
    expect(
      (
        await api()
          .get(`/calendar/events/${id}`)
          .set(bearer(admin.accessToken))
      ).status,
    ).toBe(404)
  })
})

describe('생일', () => {
  it('PATCH /members/me 로 등록하면 생일 목록과 내 정보에 MM-DD로 나온다', async () => {
    await createUser({ loginId: 'u1' })
    await createUser({ loginId: 'u2' })
    const u1 = await login('u1')
    const u2 = await login('u2')

    const set = await api()
      .patch('/members/me')
      .set(bearer(u1.accessToken))
      .send({ birthday: '05-12' })
    expect(set.status).toBe(200)
    expect(set.body.data).not.toHaveProperty('birthday') // 멤버 상세(공개)에는 안 나옴
    await api()
      .patch('/members/me')
      .set(bearer(u2.accessToken))
      .send({ birthday: '02-29' })

    const me = await api().get('/users/me').set(bearer(u1.accessToken))
    expect(me.body.data.birthday).toBe('05-12')

    const all = await api()
      .get('/calendar/birthdays')
      .set(bearer(u1.accessToken))
    expect(all.body.data.map((b: { birthday: string }) => b.birthday)).toEqual(
      ['02-29', '05-12'],
    )

    const may = await api()
      .get('/calendar/birthdays?month=5')
      .set(bearer(u1.accessToken))
    expect(may.body.data).toHaveLength(1)
    expect(may.body.data[0]).toMatchObject({ month: 5, day: 12 })

    // 지우기
    await api()
      .patch('/members/me')
      .set(bearer(u1.accessToken))
      .send({ birthday: null })
    const after = await api()
      .get('/calendar/birthdays')
      .set(bearer(u1.accessToken))
    expect(after.body.data).toHaveLength(1)
  })

  it('형식이 틀리거나 없는 날짜면 400', async () => {
    await createUser({ loginId: 'u1' })
    const t = await login('u1')
    for (const birthday of ['5-12', '2003-05-12', '13-01', '04-31', '00-10']) {
      const res = await api()
        .patch('/members/me')
        .set(bearer(t.accessToken))
        .send({ birthday })
      expect(res.status, birthday).toBe(400)
    }
  })
})

describe('프로젝트 기수', () => {
  it('generation으로 등록하고 기수별로 걸러 볼 수 있다', async () => {
    await createUser({ loginId: 'u1' })
    const t = await login('u1')
    const make = (title: string, generation: number | null) =>
      api()
        .post('/projects')
        .set(bearer(t.accessToken))
        .send({ title, status: 'ended', generation })

    expect((await make('UoScholar', 3)).body.data.generation).toBe(3)
    await make('TROUOS', 3)
    await make('With Kim', 5)
    await make('기수 미정', null)

    const gen3 = await api().get('/projects?status=ended&generation=3')
    expect(gen3.status).toBe(200)
    expect(gen3.body.data).toHaveLength(2)
    expect(
      gen3.body.data.every((p: { generation: number }) => p.generation === 3),
    ).toBe(true)

    const all = await api().get('/projects?status=ended')
    expect(all.body.data.map((p: { generation: number | null }) => p.generation)).toEqual(
      [5, 3, 3, null],
    )
  })
})
