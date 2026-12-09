declare module '@deepseek-ai/dsh-client-ui-primitives' {
  import type {
    ButtonHTMLAttributes,
    ForwardRefExoticComponent,
    JSX,
    ReactNode,
    RefAttributes,
  } from 'react';

  export interface IconProps {
    size?: number;
    className?: string;
    'aria-hidden'?: boolean | 'true' | 'false';
  }

  export type IconComponent = (props: IconProps) => JSX.Element;

  export const IconChevronRightOutlineRegular: IconComponent;
  export const IconCheckOutlineRegular: IconComponent;
  export const IconCloseOutlineRegular: IconComponent;
  export const IconRefreshOutlineRegular: IconComponent;

  export type ButtonVariant = 'primary' | 'ghost' | 'outline' | 'toolbar';

  export const Button: ForwardRefExoticComponent<
    {
      variant?: ButtonVariant;
      size?: 'md' | 'sm';
      icon?: ReactNode;
      className?: string | undefined;
      children?: ReactNode;
    } & ButtonHTMLAttributes<HTMLButtonElement> &
      RefAttributes<HTMLButtonElement>
  >;
}
