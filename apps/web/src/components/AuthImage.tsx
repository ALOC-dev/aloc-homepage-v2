import type { ImgHTMLAttributes } from 'react'
import { useAuthImage } from '../api'

/**
 * 로그인이 필요한 서버 이미지(앨범 사진 등)를 표시한다.
 * <img src={url}>은 토큰을 못 붙여서 useAuthImage로 받아온 주소를 쓴다.
 * 받는 중이거나 실패하면 같은 크기의 빈 회색 칸을 보여준다.
 */
export default function AuthImage({
  url,
  alt = '',
  className = '',
  ...rest
}: { url: string | null | undefined } & Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  'src'
>) {
  const { src } = useAuthImage(url)

  if (!src) {
    return (
      <div role='img' aria-label={alt} className={`bg-black/10 ${className}`} />
    )
  }
  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      className={className}
      {...rest}
    />
  )
}
