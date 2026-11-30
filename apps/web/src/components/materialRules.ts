/**
 * 지식공유회 발표의 입력 규칙. 발표 올리기 화면과 상세 화면이 같이 쓴다.
 * 서버 규칙과 같게 맞춘다 (materials.router.ts, attachments.ts, upload.ts의 attachment)
 */
export const TITLE_MAX = 200
export const CONTENT_MAX = 20000
/** 한 번에 올릴 수 있는 파일 수 */
export const FILE_MAX_COUNT = 10
export const LINK_TITLE_MAX = 200
export const ALLOWED_EXTENSIONS = [
  '.pdf',
  '.ppt',
  '.pptx',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.hwp',
  '.hwpx',
  '.txt',
  '.md',
  '.zip',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
]

export function isHttpUrl(value: string) {
  try {
    const { protocol } = new URL(value)
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

function extensionOf(name: string) {
  const dot = name.lastIndexOf('.')
  return dot >= 0 ? name.slice(dot).toLowerCase() : ''
}

/** 올릴 파일 검사. 문제가 없으면 null, 있으면 화면에 보여줄 문구 */
export function checkFiles(picked: File[], alreadyCount = 0) {
  const invalid = picked.find(
    (f) => !ALLOWED_EXTENSIONS.includes(extensionOf(f.name)),
  )
  if (invalid) return `'${invalid.name}'은(는) 올릴 수 없는 파일 형식이에요.`
  if (alreadyCount + picked.length > FILE_MAX_COUNT)
    return `파일은 한 번에 최대 ${FILE_MAX_COUNT}개까지 올릴 수 있어요.`
  return null
}

export const LINK_URL_ERROR = '링크는 https://로 시작하는 주소로 입력해 주세요.'
