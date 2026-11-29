import type * as React from 'react';
import { cn } from '@/lib/utils';
import { fieldClass } from './input.tsx';

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(fieldClass, 'h-auto min-h-16 py-1.5 pointer-coarse:h-auto', className)}
      {...props}
    />
  );
}

export { Textarea };
