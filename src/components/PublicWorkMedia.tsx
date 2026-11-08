import { useState } from "react";
export function PublicWorkMedia({
  mediaId,
  title,
}: {
  mediaId: string;
  title: string;
}) {
  const [error, setError] = useState(false),
    [retry, setRetry] = useState(0);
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
          setRetry((value) => value + 1);
        }}
      >
        Retry
      </button>
    </div>
  ) : (
    <img
      key={retry}
      className="work-sample-image"
      src={"/portfolio-media/" + encodeURIComponent(mediaId)}
      alt={title}
      loading="lazy"
      onError={() => setError(true)}
    />
  );
}
