/**
 * Cloudflare Pages Function — R2 이미지 프록시
 *
 * /images/* 요청을 R2 버킷에서 읽어 반환합니다.
 * Cache-Control 헤더로 브라우저/CDN 캐싱을 설정합니다.
 */

interface Env {
  PHOTOS: R2Bucket;
}

const CONTENT_TYPES: Record<string, string> = {
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
};

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const { params, env } = context;

  // params.path is an array of path segments: ["v20260208", "small", "000001.webp"]
  const pathSegments = Array.isArray(params.path) ? params.path : [params.path];
  const key = pathSegments.join('/');

  if (!key) {
    return new Response('Not Found', { status: 404 });
  }

  const object = await env.PHOTOS.get(key);

  if (!object) {
    return new Response('Not Found', { status: 404 });
  }

  // Determine content type from extension
  const ext = key.substring(key.lastIndexOf('.')).toLowerCase();
  const contentType = CONTENT_TYPES[ext] || 'application/octet-stream';

  const headers = new Headers();
  headers.set('Content-Type', contentType);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('ETag', object.httpEtag);

  // Support conditional requests
  const ifNoneMatch = context.request.headers.get('If-None-Match');
  if (ifNoneMatch === object.httpEtag) {
    return new Response(null, { status: 304, headers });
  }

  return new Response(object.body, { headers });
};
