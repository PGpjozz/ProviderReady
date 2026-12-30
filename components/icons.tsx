const P = {
  home: "M4 11.5 12 5l8 6.5M6.5 10v9h11v-9", groups: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-6 8c0-3 2.5-5 6-5s6 2 6 5M16 5.5a3 3 0 0 1 0 5.500M17.500 14.300c2.200.6 3.500 2.300 3.500 4.700",
  learners: "M3 9l9-4 9 4-9 4-9-4Zm4 2.200V16c1.500 1.300 3 2 5 2s3.500-.7 5-2v-4.800M21 9v5", shield: "M12 4l7 2.500V12c0 4-3 6.700-7 8-4-1.300-7-4-7-8V6.500L12 4Zm-3 8 2.200 2.200L15.500 10",
  calendar: "M5 6.500h14V19H5V6.500ZM5 10.500h14M8.500 4.500v3.500M15.500 4.500v3.500", settings: "M5 7h8m4 0h2M5 12h2m4 0h8M5 17h8m4 0h2M15 5v4M9 10v4M15 15v4", more: "M5 7h14M5 12h14M5 17h14",
  check: "M5 12.500l4.500 4.500L19 7.500", right: "M9.500 6l6 6-6 6", alert: "M12 5l8.500 14h-17L12 5Zm0 5.500v4M12 16.700v.3", download: "M12 5v10m-4-4 4 4 4-4M5 19h14", plus: "M12 5v14M5 12h14", pen: "M5 19l1-4L16 5l3 3L9 18l-4 1Z", file: "M7 4.500h7l4 4V19.500H7v-15Zm7 0v4h4", play: "M8 5.500v13l10.500-6.500L8 5.500Z",
};
export type IconName = keyof typeof P;
export const Icon = ({ name, size = 22 }: { name: IconName; size?: number }) => <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[name]} /></svg>;
