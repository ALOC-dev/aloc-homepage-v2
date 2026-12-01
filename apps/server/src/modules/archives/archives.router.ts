import { Router } from 'express'
import { z } from 'zod'
import { asyncHandler } from '../../common/asyncHandler.js'
import { notFound } from '../../common/errors.js'
import { created, noContent, ok, paginated } from '../../common/response.js'
import {
  id,
  paginationQuery,
  parse,
  parseId,
  toSkipTake,
} from '../../common/validation.js'
import { prisma } from '../../db/prisma.js'
import { getUser, requireAuth } from '../../middlewares/auth.js'
import { upload } from '../../middlewares/upload.js'
import { attachFilesAndLink } from '../files/attachments.js'
import {
  collectStoredNames,
  fileSelect,
  linkSelect,
  removeStoredFiles,
  toFileDto,
  toLinkDto,
} from '../files/files.service.js'

export const archivesRouter = Router()
archivesRouter.use('/archives', requireAuth) // 아카이브는 전부 로그인 필요

export const listQuery = paginationQuery.extend({
  /** 올린 사람(멤버) id. 아카이브 화면의 "2기_배은주" 폴더 = 이 사람이 올린 자료 */
  userId: id.optional(),
  q: z.string().trim().max(100).optional(),
})

/** 모든 필드 선택. 제목을 안 보내면 빈 문자열 */
export const createBody = z.object({
  title: z.string().trim().max(200).default(''),
  content: z.string().max(20000).default(''),
})

export const updateBody = z
  .object({
    title: z.string().trim().max(200),
    content: z.string().max(20000),
  })
  .partial()

const author = { select: { id: true, name: true } } as const

const getArchive = async (archiveId: number) => {
  const a = await prisma.archive.findUnique({
    where: { id: archiveId },
    include: {
      createdBy: author,
      files: { select: fileSelect, orderBy: { id: 'asc' } },
      links: { select: linkSelect, orderBy: { id: 'asc' } },
    },
  })
  if (!a) throw notFound('자료')
  return {
    id: a.id,
    title: a.title,
    content: a.content,
    createdBy: { userId: a.createdBy.id, name: a.createdBy.name },
    files: a.files.map(toFileDto),
    links: a.links.map(toLinkDto),
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
  }
}

/** 로그인 멤버 누구나 수정·삭제 가능 (팀 결정). 존재 여부만 확인 */
const findArchive = async (archiveId: number) => {
  const a = await prisma.archive.findUnique({ where: { id: archiveId } })
  if (!a) throw notFound('자료')
  return a
}

// GET /archives — 자료 목록. ?userId=&q=&page=&size=
// 사람 폴더를 눌렀을 때 한 번에 그릴 수 있도록 각 자료의 파일·링크도 함께 내려줌
archivesRouter.get(
  '/archives',
  asyncHandler(async (req, res) => {
    const { userId, q, ...page } = parse(listQuery, req.query)
    const where = {
      createdById: userId,
      ...(q && {
        title: { contains: q } /* MySQL 기본 collation은 대소문자 무시 */,
      }),
    }
    const [rows, total] = await prisma.$transaction([
      prisma.archive.findMany({
        where,
        include: {
          createdBy: author,
          files: { select: fileSelect, orderBy: { id: 'asc' } },
          links: { select: linkSelect, orderBy: { id: 'asc' } },
        },
        orderBy: { id: 'desc' },
        ...toSkipTake(page),
      }),
      prisma.archive.count({ where }),
    ])
    paginated(
      res,
      rows.map((a) => ({
        id: a.id,
        title: a.title,
        createdBy: { userId: a.createdBy.id, name: a.createdBy.name },
        files: a.files.map(toFileDto),
        links: a.links.map(toLinkDto),
        fileCount: a.files.length,
        linkCount: a.links.length,
        createdAt: a.createdAt,
      })),
      { ...page, total },
    )
  }),
)

// GET /archives/:archiveId — 자료 상세
archivesRouter.get(
  '/archives/:archiveId',
  asyncHandler(async (req, res) => {
    ok(res, await getArchive(parseId(req.params.archiveId)))
  }),
)

// POST /archives — 자료 등록
archivesRouter.post(
  '/archives',
  asyncHandler(async (req, res) => {
    const data = parse(createBody, req.body)
    const a = await prisma.archive.create({
      data: { ...data, createdById: getUser(req).id },
    })
    created(res, await getArchive(a.id))
  }),
)

// PATCH /archives/:archiveId — 자료 수정
archivesRouter.patch(
  '/archives/:archiveId',
  asyncHandler(async (req, res) => {
    const archiveId = parseId(req.params.archiveId)
    await findArchive(archiveId)
    const data = parse(updateBody, req.body)
    await prisma.archive.update({ where: { id: archiveId }, data })
    ok(res, await getArchive(archiveId))
  }),
)

// DELETE /archives/:archiveId — 자료 삭제
archivesRouter.delete(
  '/archives/:archiveId',
  asyncHandler(async (req, res) => {
    const archiveId = parseId(req.params.archiveId)
    await findArchive(archiveId)
    const storedNames = await collectStoredNames({ archiveId })
    await prisma.archive.delete({ where: { id: archiveId } }) // files·links cascade
    await removeStoredFiles(storedNames)
    noContent(res)
  }),
)

// POST /archives/:archiveId/files — 파일·링크 첨부
archivesRouter.post(
  '/archives/:archiveId/files',
  upload('attachment').array('files', 10),
  asyncHandler(async (req, res) => {
    const archiveId = parseId(req.params.archiveId)
    await findArchive(archiveId)
    created(res, await attachFilesAndLink(req, { archiveId }, getUser(req).id))
  }),
)
