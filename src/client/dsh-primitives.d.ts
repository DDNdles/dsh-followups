declare module '@deepseek-ai/dsh-client-ui-primitives' {
  import type { JSX } from 'react';

  export interface IconProps {
    size?: number;
    className?: string;
    'aria-hidden'?: boolean | 'true' | 'false';
  }

  export type IconComponent = (props: IconProps) => JSX.Element;

  export const IconCheckOutlineRegular: IconComponent;
}
