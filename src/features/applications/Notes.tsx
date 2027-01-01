import { useRef, useState } from 'react'
import { openNotes } from './notesShortcut'
import { Button } from '@/components/ui/controls'
import { Dialog } from '@/components/ui/overlays'

export function NotesDialog({
  value,
  save,
  cancel,
}: {
  value: string
  save: (text: string) => void
  cancel: () => void
}) {
  const [text, setText] = useState(value)
  return (
    <Dialog title="Edit notes" onClose={cancel} className="w-[min(40rem,calc(100%-2rem))]">
      <textarea
        autoFocus
        aria-label="Notes"
        className="field-control h-[min(45dvh,24rem)] resize-y p-3 leading-relaxed"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <div className="mt-4 flex justify-end gap-2">
        <Button onClick={cancel}>Cancel</Button>
        <Button variant="primary" onClick={() => save(text)}>
          Save
        </Button>
      </div>
    </Dialog>
  )
}

export function NotesInput({
  value,
  onChange,
  onExpand,
}: {
  value: string
  onChange: (text: string) => void
  onExpand?: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  function close() {
    setExpanded(false)
    requestAnimationFrame(() => input.current?.focus())
  }
  return (
    <>
      <textarea
        ref={input}
        aria-label="Notes"
        aria-keyshortcuts="Shift+Enter"
        title="Shift+Enter to expand notes"
        rows={3}
        className="field-control py-2"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => openNotes(event, onExpand ?? (() => setExpanded(true)))}
      />
      {expanded && (
        <NotesDialog
          value={value}
          cancel={close}
          save={(text) => {
            onChange(text)
            close()
          }}
        />
      )}
    </>
  )
}
