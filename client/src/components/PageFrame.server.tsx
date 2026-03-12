import type { ReactNode } from 'react';

export const PageFrameServer = (props: { children: ReactNode }) => (
  <div className="relative min-h-screen bg-background text-foreground transition-colors">
    <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top,_rgba(31,41,55,0.08),_transparent_50%),radial-gradient(circle_at_bottom,_rgba(34,197,94,0.08),_transparent_45%)] dark:bg-[radial-gradient(circle_at_top,_rgba(163,230,53,0.12),_transparent_45%),radial-gradient(circle_at_bottom,_rgba(34,211,238,0.10),_transparent_45%)]" />
    {props.children}
  </div>
);
