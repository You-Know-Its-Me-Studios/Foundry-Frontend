import { Fragment, type ReactNode } from "react";
import { Link } from "./ApplicationNavigation";
import styles from "./ConsentText.module.css";

export type ConsentLink = { phrase: string; to: string; external?: boolean };
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Shows an agreement statement exactly as written, with the documents it names as links. */
export function ConsentStatement({ text, links }: { text: string; links: ConsentLink[] }) {
  if (!links.length) return <>{text}</>;
  const pattern = new RegExp(`(${links.map(link => escape(link.phrase)).join("|")})`);
  return (
    <>
      {text.split(pattern).map((part, index) => {
        const link = links.find(item => item.phrase === part);
        if (!link) return <Fragment key={index}>{part}</Fragment>;
        return link.external ? (
          <a key={index} href={link.to} target="_blank" rel="noopener noreferrer">
            {part}
          </a>
        ) : (
          <Link key={index} to={link.to} target="_blank" rel="noopener noreferrer">
            {part}
          </Link>
        );
      })}
    </>
  );
}

/** The quiet box that holds the agreement wording next to the button that completes it. `plain`
 * drops the box for the one legal line under a sign-up form. */
export function ConsentBox({ children, plain = false }: { children: ReactNode; plain?: boolean }) {
  return <div className={plain ? styles.line : styles.box}>{children}</div>;
}
