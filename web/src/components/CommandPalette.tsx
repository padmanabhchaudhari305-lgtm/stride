import { KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";

export interface Command { id: string; label: string; hint?: string; run: () => void }

interface Props { open: boolean; onClose: () => void; commands: Command[] }

export default function CommandPalette({ open, onClose, commands }: Props) {
  const [q, setQ] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? commands.filter((c) => c.label.toLowerCase().includes(s)) : commands;
  }, [q, commands]);

  useEffect(() => {
    if (open) {
      setQ("");
      setIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => setIndex(0), [q]);

  if (!open) return null;

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setIndex((i) => Math.min(i + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") {
      e.preventDefault();
      const cmd = results[index];
      if (cmd) { onClose(); cmd.run(); }
    } else if (e.key === "Escape") onClose();
  }

  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="palette" role="dialog" aria-label="Command palette" onMouseDown={(e) => e.stopPropagation()}>
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Jump to a project or run an action"
          aria-label="Search commands"
        />
        <ul>
          {results.map((c, i) => (
            <li key={c.id}>
              <button
                className={i === index ? "active" : ""}
                onMouseEnter={() => setIndex(i)}
                onClick={() => { onClose(); c.run(); }}
              >
                <span>{c.label}</span>
                {c.hint && <small>{c.hint}</small>}
              </button>
            </li>
          ))}
          {results.length === 0 && <li className="none">Nothing matches “{q}”.</li>}
        </ul>
      </div>
    </div>
  );
}
