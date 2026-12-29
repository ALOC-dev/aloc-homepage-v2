import type { ClientRateLimitInfo, Options, Store } from 'express-rate-limit'
import type { PrismaClient } from '../../generated/prisma/client.js'

/**
 * 로그인 시도 횟수를 DB(RateLimit 테이블)에 저장하는 express-rate-limit 저장소.
 * 서버리스에서는 인스턴스마다 메모리가 달라서, 기본 메모리 저장소를 쓰면 횟수가 따로 세어진다.
 */
export class PrismaRateLimitStore implements Store {
  /** 여러 인스턴스가 횟수를 공유한다는 표시 (express-rate-limit의 중복 집계 검사용) */
  localKeys = false
  prefix: string
  private windowMs = 60_000

  constructor(
    private readonly prisma: PrismaClient,
    prefix: string,
  ) {
    this.prefix = prefix
  }

  init(options: Options) {
    this.windowMs = options.windowMs
  }

  async get(key: string): Promise<ClientRateLimitInfo | undefined> {
    const row = await this.prisma.rateLimit.findUnique({
      where: { key: this.prefix + key },
    })
    if (!row || row.resetAt <= new Date()) return undefined
    return { totalHits: row.hits, resetTime: row.resetAt }
  }

  async increment(key: string): Promise<ClientRateLimitInfo> {
    const id = this.prefix + key
    const now = new Date()
    // 제한 시간이 지난 기록은 지우고 1부터 다시 센다
    await this.prisma.rateLimit.deleteMany({
      where: { key: id, resetAt: { lte: now } },
    })
    // Postgres에서는 INSERT ... ON CONFLICT 한 문장이라 동시에 들어와도 횟수가 빠지지 않는다
    const row = await this.prisma.rateLimit.upsert({
      where: { key: id },
      create: {
        key: id,
        hits: 1,
        resetAt: new Date(now.getTime() + this.windowMs),
      },
      update: { hits: { increment: 1 } },
    })
    if (row.hits === 1) await this.removeExpired(now)
    return { totalHits: row.hits, resetTime: row.resetAt }
  }

  async decrement(key: string) {
    await this.prisma.rateLimit.updateMany({
      where: { key: this.prefix + key, hits: { gt: 0 } },
      data: { hits: { decrement: 1 } },
    })
  }

  async resetKey(key: string) {
    await this.prisma.rateLimit.deleteMany({
      where: { key: this.prefix + key },
    })
  }

  /** 다른 IP의 지난 기록 정리. 실패해도 로그인에는 영향이 없도록 로그만 남긴다 */
  private async removeExpired(now: Date) {
    try {
      await this.prisma.rateLimit.deleteMany({
        where: { resetAt: { lte: now } },
      })
    } catch (err) {
      console.error('지난 로그인 시도 기록 정리 실패:', err)
    }
  }
}
