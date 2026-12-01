import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../src/db/prisma.js'
import { api, bearer, createUser, login, resetDb } from './helpers.js'

beforeEach(resetDb)
afterAll(() => prisma.$disconnect())

describe('아카이브: 사람별 폴더', () => {
  it('제목 없이 빈 body로 만들 수 있다', async () => {
    await createUser({ loginId: 'u1' })
    const t = await login('u1')

    const res = await api()
      .post('/archives')
      .set(bearer(t.accessToken))
      .send({})
    expect(res.status).toBe(201)
    expect(res.body.data.title).toBe('')
    expect(res.body.data).not.toHaveProperty('category')
  })

  it('?userId= 로 그 사람이 올린 자료만, 파일·링크와 함께 온다', async () => {
    const eunju = await createUser({ loginId: 'eunju' })
    await createUser({ loginId: 'other' })
    const a = await login('eunju')
    const b = await login('other')

    const mine = await api()
      .post('/archives')
      .set(bearer(a.accessToken))
      .send({ title: '이력서' })
    await api()
      .post(`/archives/${mine.body.data.id}/files`)
      .set(bearer(a.accessToken))
      .attach('files', Buffer.from('%PDF-1.4'), {
        filename: '이력서.pdf',
        contentType: 'application/pdf',
      })
    await api()
      .post(`/archives/${mine.body.data.id}/files`)
      .set(bearer(a.accessToken))
      .send({ url: 'https://github.com/ALOC-dev', title: '포트폴리오' })

    await api()
      .post('/archives')
      .set(bearer(b.accessToken))
      .send({ title: '다른 사람 자료' })

    const res = await api()
      .get(`/archives?userId=${eunju.id}`)
      .set(bearer(a.accessToken))
    expect(res.status).toBe(200)
    expect(res.body.data).toHaveLength(1)
    expect(res.body.data[0]).toMatchObject({
      title: '이력서',
      createdBy: { userId: eunju.id },
      fileCount: 1,
      linkCount: 1,
    })
    expect(res.body.data[0].files[0].originalName).toBe('이력서.pdf')
    expect(res.body.data[0].links[0].url).toBe('https://github.com/ALOC-dev')

    const all = await api().get('/archives').set(bearer(a.accessToken))
    expect(all.body.data).toHaveLength(2)
  })
})
