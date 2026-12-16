import { useState } from "react";
import { useT } from "./i18n.js";

// Password box with a show/hide button. Takes the same props as <input>.
export function PasswordInput(props) {
  const t = useT();
  const [shown, setShown] = useState(false);
  const label = t(shown ? "Hide password" : "Show password");
  return (
    <div className="pw">
      <input {...props} type={shown ? "text" : "password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      {/* preventDefault on mousedown keeps the cursor in the box */}
      <button type="button" aria-label={label} title={label} aria-controls={props.id}
        onMouseDown={(e) => e.preventDefault()} onClick={() => setShown(!shown)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />
          {shown && <path d="m4 4 16 16" />}
        </svg>
      </button>
    </div>
  );
}
