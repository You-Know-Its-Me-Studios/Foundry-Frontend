import { useState } from "react";
import { LightboxImage } from "./ImageLightbox";

export function PublicWorkMedia({ mediaId, title }: { mediaId: string; title: string }) {
  const [error, setError] = useState(false),
    [retry, setRetry] = useState(0);
  const src = "/portfolio-media/" + encodeURIComponent(mediaId);
  return error ? (
    <div role="status">
      Preview unavailable.{" "}
      <a
        className="text-link"
        href={"/portfolio-media/" + encodeURIComponent(mediaId) + "/attachment"}
      >
        Open Attachment
      </a>{" "}
      <button
        className="text-link"
        onClick={() => {
          setError(false);
          setRetry(value => value + 1);
        }}
      >
        Retry
      </button>
    </div>
  ) : (
    <LightboxImage key={retry} items={[{ src, alt: title }]}>
      {() => (
        <img
          className="work-sample-image"
          src={src}
          alt={title}
          loading="lazy"
          onError={() => setError(true)}
        />
      )}
    </LightboxImage>
  );
}
