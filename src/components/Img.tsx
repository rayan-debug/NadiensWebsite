import type { Media } from '@/lib/types';

/**
 * Responsive image from the media store. Uses the WebP renditions made at upload
 * time; falls back gracefully (a soft stone panel) when the image is missing.
 */
export function Img({
  media, alt, sizes = '100vw', priority = false, className, style,
}: {
  media: Media | null | undefined;
  alt?: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  if (!media || media.kind !== 'image') {
    return <div className={className} style={{ width: '100%', height: '100%', background: 'var(--stone)', ...style }} role="img" aria-label={alt ?? ''} />;
  }
  const widths = JSON.parse(media.variants || '[]') as number[];
  const src = (w: number) => `/media/${media.id}/w${w}.webp?v=${media.version}`;
  const fallback = widths.length ? src(widths.find((w) => w >= 960) ?? widths[widths.length - 1]) : `/media/${media.id}/file.${media.ext}?v=${media.version}`;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={fallback}
      srcSet={widths.map((w) => `${src(w)} ${w}w`).join(', ') || undefined}
      sizes={sizes}
      alt={alt ?? media.alt ?? ''}
      width={media.width ?? undefined}
      height={media.height ?? undefined}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
      className={className}
      style={style}
    />
  );
}
