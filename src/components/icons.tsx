import type { SVGProps } from "react";

type IconName = "arrow-left" | "search" | "check" | "plus" | "folder" | "slack";
export function Icon({ name, ...props }: SVGProps<SVGSVGElement> & { name: IconName }) {
  const paths = {
    "arrow-left": <path d="M19 12H5m0 0 6-6m-6 6 6 6" />,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    plus: <path d="M12 5v14M5 12h14" />,
    folder: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
    slack: <><path d="M9 3v8H6.5a2.5 2.5 0 1 1 2.5-2.5M21 9h-8V6.5A2.5 2.5 0 1 1 15.5 9M15 21v-8h2.5a2.5 2.5 0 1 1-2.5 2.5M3 15h8v2.5A2.5 2.5 0 1 1 8.5 15" /></>,
  };
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>{paths[name]}</svg>;
}
