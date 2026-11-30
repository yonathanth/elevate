import type { ReactNode } from 'react';
import './panel.css';

/** The visual foundation of the signed-in management app. */
export default function PanelFrame({ children }: { children: ReactNode }) {
  return <div className="elevate-panel">{children}</div>;
}
