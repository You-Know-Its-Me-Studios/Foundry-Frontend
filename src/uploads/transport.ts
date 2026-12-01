/** Direct private-storage PUT; no application credentials are sent to storage. */
export function putUploadPart(
  url: string,
  data: Blob,
  signal: AbortSignal,
  progress: (loaded: number) => void
) {
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest(),
      abort = () => xhr.abort(),
      finish = () => signal.removeEventListener("abort", abort);
    signal.addEventListener("abort", abort, { once: true });
    xhr.open("PUT", url);
    xhr.withCredentials = false;
    xhr.upload.onprogress = event => {
      if (event.lengthComputable) progress(event.loaded);
    };
    xhr.onabort = () => {
      finish();
      reject(signal.reason || new DOMException("Upload canceled.", "AbortError"));
    };
    xhr.onerror = () => {
      finish();
      reject(new Error("Connection lost. Retry the upload."));
    };
    xhr.onload = () => {
      finish();
      const etag = xhr.getResponseHeader("ETag");
      if (xhr.status >= 200 && xhr.status < 300 && etag) {
        progress(data.size);
        resolve(etag);
      } else reject(new Error("Part of the upload couldn't be confirmed. Please retry the upload."));
    };
    if (signal.aborted) {
      finish();
      reject(signal.reason);
      return;
    }
    xhr.send(data);
  });
}
