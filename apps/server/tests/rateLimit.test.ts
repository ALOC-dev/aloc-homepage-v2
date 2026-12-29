import express from 'express'
import rateLimit from 'express-rate-limit'
import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../src/db/prisma.js'
import { PrismaRateLimitStore } from '../src/modules/auth/prismaRateLimitStore.js'

beforeEach(() => prisma.rateLimit.deleteMany())
afterAll(() => prisma.$disconnect())

/** 서버 인스턴스 1개를 흉내 낸 앱 (15분에 3회) */
const instance = (skipSuccessfulRequests = false) => {
  const app = express()
  app.post(
    '/login',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 3,
      skipSuccessfulRequests,
      store: new PrismaRateLimitStore(prisma, 'login:'),
    }),
    (req, res) => {
      res.sendStatus(req.query.ok ? 200 : 401)
    },
  )
  return app
}

const makeStore = () => {
  const store = new PrismaRateLimitStore(prisma, 'login:')
  store.init({ windowMs: 60_000 } as Parameters<typeof store.init>[0])
  return store
}

describe('PrismaRateLimitStore', () => {
  it('서버 인스턴스가 달라도 횟수를 합쳐서 센다', async () => {
    const [a, b] = [instance(), instance()]
    expect((await request(a).post('/login')).status).toBe(401)
    expect((await request(b).post('/login')).status).toBe(401)
    expect((await request(a).post('/login')).status).toBe(401)
    expect((await request(b).post('/login')).status).toBe(429)
  })

  it('동시에 들어온 요청도 빠짐없이 센다', async () => {
    const store = makeStore()
    await Promise.all(
      Array.from({ length: 30 }, () => store.increment('1.1.1.1')),
    )
    expect((await store.get('1.1.1.1'))?.totalHits).toBe(30)
  })

  it('제한 시간이 지나면 1부터 다시 세고, 지난 기록은 지운다', async () => {
    const past = new Date(Date.now() - 1000)
    await prisma.rateLimit.createMany({
      data: [
        { key: 'login:1.1.1.1', hits: 99, resetAt: past },
        { key: 'login:2.2.2.2', hits: 99, resetAt: past },
      ],
    })
    expect((await makeStore().increment('1.1.1.1')).totalHits).toBe(1)
    expect(await prisma.rateLimit.count()).toBe(1)
  })

  it('skipSuccessfulRequests를 켜면 성공한 로그인은 세지 않는다', async () => {
    const app = instance(true)
    for (let i = 0; i < 5; i++) {
      expect((await request(app).post('/login?ok=1')).status).toBe(200)
      // 횟수 차감은 응답이 나간 뒤에 실행된다
      await expect
        .poll(async () => (await prisma.rateLimit.findFirst())?.hits)
        .toBe(0)
    }
  })
})
