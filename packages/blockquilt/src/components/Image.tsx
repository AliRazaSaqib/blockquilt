import { useContext, useState } from "react";
import { ImagePolicyContext } from "../renderer/image-policy";
import type { ImageBlock } from "../schema/blocks";
import { cx, surface } from "./styles";
import type { BlockComponentProps } from "./types";

/**
 * Renders an `image` block as a framed figure: the image fills a card and the
 * caption sits in a footer bar. The URL is already validated as https; it only
 * loads when its host is allowed by the app (`<BlockQuilt imageHosts>`).
 * Otherwise, or if loading fails, a placeholder with the alt text takes its
 * place, so the meaning is never lost.
 *
 * Loaded images use `referrerPolicy="no-referrer"` and lazy loading. Width and
 * height (when given) reserve the right space before the image arrives.
 */
export function BlockImage({ block, className }: BlockComponentProps<ImageBlock>) {
  const allow = useContext(ImagePolicyContext);
  const [failed, setFailed] = useState(false);
  const url = new URL(block.src);
  const showImage = allow(url) && !failed;
  const ratio = block.width && block.height ? `${block.width} / ${block.height}` : undefined;

  return (
    <figure
      data-blockquilt-block="image"
      data-blockquilt-id={block.id}
      className={cx(surface, "overflow-hidden", className)}
    >
      {showImage ? (
        <img
          src={block.src}
          alt={block.alt}
          width={block.width}
          height={block.height}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          style={ratio ? { aspectRatio: ratio } : undefined}
          className="block max-h-[28rem] w-full bg-bq-surface-muted object-cover"
        />
      ) : (
        <div
          role="img"
          aria-label={block.alt}
          style={ratio ? { aspectRatio: ratio } : undefined}
          className="flex max-h-[28rem] min-h-40 w-full flex-col items-center justify-center gap-2 bg-bq-surface-muted px-6 py-8 text-center"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-8 fill-none stroke-bq-fg-muted"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <circle cx="9" cy="10" r="1.75" />
            <path d="m21 16-5-5-9 9" />
          </svg>
          <span aria-hidden="true" className="max-w-md text-sm font-medium text-bq-fg">
            {block.alt}
          </span>
          <span aria-hidden="true" className="text-xs text-bq-fg-muted">
            {failed
              ? "The image could not be loaded."
              : `Image from ${url.hostname} was not loaded.`}
          </span>
        </div>
      )}
      {block.caption && (
        <figcaption className="border-t border-bq-border px-4 py-3 text-sm text-bq-fg-muted">
          {block.caption}
        </figcaption>
      )}
    </figure>
  );
}
