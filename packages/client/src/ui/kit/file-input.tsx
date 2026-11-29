import type * as React from 'react';

/**
 * The file chooser inside a Button's `<label>`: pressing the button opens it.
 * It is hidden from sight only, so Tab reaches it and Enter opens it; the
 * button shows its focus ring.
 */
function FileInput(props: Readonly<Omit<React.ComponentProps<'input'>, 'type' | 'hidden'>>) {
  return <input data-slot="file-input" type="file" className="sr-only" {...props} />;
}

export { FileInput };
