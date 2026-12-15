import { useRef } from 'react';

// A button that opens the file picker and hands over the chosen file.
export default function ImportButton({ onFile, style, children }) {
  const inputRef = useRef(null);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        aria-label="Progress file to import"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files[0];
          e.target.value = ''; // so the same file can be chosen again
          if (file) onFile(file);
        }}
      />
      <button type="button" onClick={() => inputRef.current.click()} style={style}>
        {children}
      </button>
    </>
  );
}
