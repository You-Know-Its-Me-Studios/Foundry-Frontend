import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Trash } from "@phosphor-icons/react";
import type { MarketProductInput } from "../domain/marketplace";
import { Field, UploadField } from "./ui";
import { ResponsiveMedia } from "./ResponsiveMedia";
import "./listing-images.css";
type Previews = MarketProductInput["previews"];
export function MarketplacePreviewEditor({ value, onChange, destinationKey }: { value: Previews; onChange: (value: Previews) => void; destinationKey: string }) {
  const latest = useRef(value); latest.current = value;
  const [message, setMessage] = useState(""), [uploadRevision, setUploadRevision] = useState(0);
  const count = value.filter(item => item.kind === "image").length;
  const change = (index: number, patch: Partial<Previews[number]>) => onChange(value.map((item, at) => at === index ? { ...item, ...patch } : item));
  const move = (index: number, direction: number) => { const next = [...value]; [next[index], next[index + direction]] = [next[index + direction], next[index]]; onChange(next); };
  return <section aria-label="Listing Images and Video Previews"><p className="hint">{count} / 10 images. Reorder previews to set their display order. Video links remain separate.</p>
    {value.map((item, index) => <div className="market-editor-row" key={item.mediaId || `${item.kind}:${index}`}>
      {item.kind === "image" && <ResponsiveMedia mediaId={item.mediaId} media={item.media} src={item.url} alt={item.alt || `Image ${index + 1}`} imageWidth={512} style={{ width: 160, height: 100, objectFit: "contain" }} />}
      {(!item.mediaId || item.kind === "video") && <Field label={item.kind === "video" ? "Video Preview URL" : "Image URL"}><input type="url" value={item.url} onChange={event => change(index, { url: event.target.value })} /></Field>}
      <Field label="Description / Alt Text"><input value={item.alt} maxLength={250} onChange={event => change(index, { alt: event.target.value })} /></Field>
      <div className="actions"><button type="button" className="icon-button" aria-label={`Move Preview ${index + 1} Earlier`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={16} /></button><button type="button" className="icon-button" aria-label={`Move Preview ${index + 1} Later`} disabled={index === value.length - 1} onClick={() => move(index, 1)}><ArrowDown size={16} /></button><button type="button" className="button subtle" onClick={() => { setMessage(""); setUploadRevision(value => value + 1); onChange(value.filter((_, at) => at !== index)); }}><Trash size={16} />Remove Preview {index + 1}</button></div>
    </div>)}
    <fieldset className="listing-image-upload" disabled={count >= 10 || value.length >= 12}><UploadField key={uploadRevision} label="Add Image" imageOnly destinationKey={destinationKey} onStored={mediaId => {
      if (latest.current.some(item => item.mediaId === mediaId)) return;
      if (latest.current.filter(item => item.kind === "image").length >= 10 || latest.current.length >= 12) { setMessage("Remove a preview before adding another. Your upload remains in My Files."); return; }
      const next: Previews = [...latest.current, { kind: "image", mediaId, url: "", alt: "" }]; latest.current = next; onChange(next); setMessage("");
    }} /></fieldset>
    <button type="button" className="button subtle" disabled={value.length >= 12} onClick={() => onChange([...value, { kind: "video", url: "", alt: "" }])}>Add Video Link</button>
    {count >= 10 && <p role="status">10-image limit reached. Remove an image to add another.</p>}{message && <p role="alert">{message}</p>}
  </section>;
}
