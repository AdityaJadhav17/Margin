import { useLayoutEffect, useRef, useState } from 'react';
import { find } from '../domain/find';
import type { Hit } from '../domain/find';
import type { Database } from '../domain/types';

interface FindProps {
  db: Database;
  onChoose: (hit: Hit) => void;
  onClose: () => void;
}

/**
 * US-115. A word of it, then Enter. A native modal dialog: Escape, the focus
 * trap and giving focus back come with it. It appears at once, with no
 * entrance, because it is opened from the keyboard many times a day.
 *
 * The cursor never leaves the field; the arrows move aria-activedescendant,
 * which is how a screen reader hears the choice (AC-115.3).
 */
export default function Find({ db, onChoose, onClose }: FindProps) {
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const hits = find(db, query);

  useLayoutEffect(() => {
    dialog.current?.showModal();
  }, []);

  function choose(hit: Hit) {
    // Closed first, so focus is back before the view it opens takes it.
    dialog.current?.close();
    onChoose(hit);
  }

  function move(to: number) {
    const next = (to + hits.length) % hits.length;
    setAt(next);
    document
      .getElementById(`find-${next}`)
      ?.scrollIntoView({ block: 'nearest' });
  }

  return (
    <dialog
      className="find"
      aria-label="Find"
      ref={dialog}
      onClose={onClose}
      // A click on the dialog itself, not in it, is a click on the backdrop.
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current?.close();
      }}
    >
      <input
        className="find__box"
        type="text"
        role="combobox"
        aria-label="Find"
        aria-autocomplete="list"
        aria-expanded={hits.length > 0}
        aria-controls="find-hits"
        aria-activedescendant={hits.length > 0 ? `find-${at}` : undefined}
        placeholder="Deadline, course, goal or note"
        autoComplete="off"
        autoFocus
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setAt(0);
        }}
        onKeyDown={(event) => {
          // Enter may only be confirming a word in a Japanese or Chinese keyboard.
          if (hits.length === 0 || event.nativeEvent.isComposing) return;
          if (event.key === 'ArrowDown') move(at + 1);
          else if (event.key === 'ArrowUp') move(at - 1);
          else if (event.key === 'Enter') choose(hits[at]!);
          else return;
          event.preventDefault();
        }}
      />
      <ul
        className="find__hits"
        id="find-hits"
        role="listbox"
        aria-label="Found"
        hidden={hits.length === 0}
      >
        {hits.map((hit, index) => (
          <li
            className="find__hit"
            id={`find-${index}`}
            key={`${hit.kind}-${hit.id}`}
            role="option"
            aria-selected={index === at}
            onMouseMove={() => setAt(index)}
            onClick={() => choose(hit)}
          >
            <span className="find__title">{hit.title}</span>
            <span className="find__detail">{hit.detail}</span>
          </li>
        ))}
      </ul>
      <p className="find__none" role="status">
        {query.trim() !== '' && hits.length === 0 && 'Nothing found'}
      </p>
    </dialog>
  );
}
