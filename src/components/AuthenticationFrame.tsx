import { useState, type ReactNode } from "react";
import { Eye, EyeSlash } from "@phosphor-icons/react";
import { Link } from "./ApplicationNavigation";
import { useApp } from "../app/state";
import { PageFrame } from "./PageFrame";
import { Field } from "./ui";
import "../auth.css";

export function AuthenticationFrame({ children }: { children: ReactNode }) {
  const { application } = useApp(), alloy = application === "alloy", name = alloy ? "Alloy" : "Foundry";
  if (!alloy) return <PageFrame className="foundry-authentication"><section className="foundry-authentication-content" aria-label="Foundry Account">{children}<nav className="foundry-authentication-footer" aria-label="Account Help"><Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link><Link to="/help">Help</Link></nav></section></PageFrame>;
  return <div data-application={application} className={`authentication-page authentication-${application}`}>
    <div className="authentication-card">
      <section className="authentication-form-side" aria-label={`${name} Account`}>
        <Link className="authentication-brand" to={alloy ? "/alloy" : "/"} aria-label={`${name} Home`}><img src={alloy ? "/media/alloy-mark.svg?v=blue" : "/media/foundry-mark.svg?v=blue"} alt="" /><span>{name}</span></Link>
        <div className="authentication-form-content">{children}</div>
        <p className="authentication-footer"><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link><Link to="/help">Help</Link></p>
      </section>
      <aside className="authentication-support" aria-label={`About ${name}`}>
        <img className="authentication-support-mark" src={alloy ? "/media/alloy-mark.svg?v=blue" : "/media/foundry-mark.svg?v=blue"} alt="" />
        <div><p className="authentication-product">{name}</p><h2>{alloy ? "A Place for Your Conversations and Communities." : "Bring Your Next Project into Focus."}</h2>
          <p>{alloy ? "Message collaborators, join communities, and keep discussions together in shared rooms." : "Discover projects, find collaborators, and share the work you are building."}</p>
          <ul>{(alloy ? ["Direct and group conversations", "Communities with shared rooms", "Your Foundry identity, a separate Alloy session"] : ["Projects and people working with AI", "Courses and practical learning resources", "A workspace for your projects and portfolio"]).map(text => <li key={text}>{text}</li>)}</ul>
        </div>
        <p className="authentication-support-note">One account for Foundry and Alloy. You choose where to sign in.</p>
      </aside>
    </div>
  </div>;
}
export function AuthenticationPassword({ value, onChange, label = "Password", newPassword = false }: { value: string; onChange: (value: string) => void; label?: string; newPassword?: boolean }) {
  const [visible, setVisible] = useState(false);
  return <Field label={label} required hint={newPassword ? "At least 12 characters." : undefined}><div className="authentication-password"><input type={visible ? "text" : "password"} value={value} onChange={event => onChange(event.target.value)} minLength={newPassword ? 12 : undefined} maxLength={128} autoComplete={newPassword ? "new-password" : "current-password"} required /><button type="button" className="icon-button" aria-label={visible ? "Hide Password" : "Show Password"} aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? <EyeSlash size={19} /> : <Eye size={19} />}</button></div></Field>;
}
