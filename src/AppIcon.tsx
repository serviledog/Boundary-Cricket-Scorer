import React from "react";
import Svg, { Circle, Line, Path, Polyline, Rect } from "react-native-svg";

export type AppIconName =
  | "new-match"
  | "open-match"
  | "teams"
  | "stats"
  | "live"
  | "guide"
  | "backup"
  | "appearance"
  | "account"
  | "settings"
  | "home"
  | "exit"
  | "more"
  | "menu"
  | "match"
  | "scorecard"
  | "overs"
  | "comparison"
  | "balls"
  | "star"
  | "back"
  | "chevron"
  | "edit"
  | "switch"
  | "share";

export function AppIcon({
  name,
  color,
  size = 24,
}: {
  name: AppIconName;
  color: string;
  size?: number;
}) {
  const common = {
    stroke: color,
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    fill: "none",
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      {name === "new-match" && (
        <>
          <Circle cx="12" cy="12" r="8.5" {...common} />
          <Line x1="12" y1="8" x2="12" y2="16" {...common} />
          <Line x1="8" y1="12" x2="16" y2="12" {...common} />
        </>
      )}
      {name === "open-match" && (
        <>
          <Path d="M3.5 7.5h6l2-2h9v13h-17z" {...common} />
          <Path d="M3.5 9.5h17" {...common} />
          <Circle cx="15.5" cy="14" r="2.3" {...common} />
        </>
      )}
      {name === "teams" && (
        <>
          <Circle cx="9" cy="8" r="3" {...common} />
          <Circle cx="17" cy="9" r="2.3" {...common} />
          <Path d="M3.5 19c.5-4 2.2-6 5.5-6s5 2 5.5 6" {...common} />
          <Path d="M14.5 14c3.1-.5 5.3 1 6 4" {...common} />
        </>
      )}
      {name === "stats" && (
        <>
          <Line x1="4" y1="20" x2="21" y2="20" {...common} />
          <Rect x="5" y="12" width="3" height="6" rx="1" {...common} />
          <Rect x="11" y="8" width="3" height="10" rx="1" {...common} />
          <Rect x="17" y="4" width="3" height="14" rx="1" {...common} />
        </>
      )}
      {name === "live" && (
        <>
          <Circle cx="12" cy="12" r="2" fill={color} />
          <Path d="M8.5 8.5a5 5 0 0 0 0 7" {...common} />
          <Path d="M15.5 8.5a5 5 0 0 1 0 7" {...common} />
          <Path d="M5.5 5.5a9 9 0 0 0 0 13" {...common} />
          <Path d="M18.5 5.5a9 9 0 0 1 0 13" {...common} />
        </>
      )}
      {name === "guide" && (
        <>
          <Path d="M4 5.5c3-1.2 5.6-.7 8 1.2v12c-2.4-1.9-5-2.4-8-1.2z" {...common} />
          <Path d="M20 5.5c-3-1.2-5.6-.7-8 1.2v12c2.4-1.9 5-2.4 8-1.2z" {...common} />
        </>
      )}
      {name === "backup" && (
        <>
          <Path d="M7 18.5h10a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.5-1.7A4.8 4.8 0 0 0 7 18.5z" {...common} />
          <Polyline points="9,13 12,10 15,13" {...common} />
          <Line x1="12" y1="10" x2="12" y2="16" {...common} />
        </>
      )}
      {name === "appearance" && (
        <>
          <Circle cx="12" cy="12" r="8.5" {...common} />
          <Path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill={color} stroke="none" />
        </>
      )}
      {name === "account" && (
        <>
          <Circle cx="12" cy="8" r="3.5" {...common} />
          <Path d="M5 20c.5-4.5 2.8-7 7-7s6.5 2.5 7 7" {...common} />
        </>
      )}
      {name === "settings" && (
        <>
          <Circle cx="12" cy="12" r="3" {...common} />
          <Path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" {...common} />
        </>
      )}
      {name === "home" && <Path d="M3.5 11.5 12 4l8.5 7.5V20h-5v-6h-7v6h-5z" {...common} />}
      {name === "exit" && (
        <>
          <Path d="M10 4H5v16h5" {...common} />
          <Line x1="8" y1="12" x2="20" y2="12" {...common} />
          <Polyline points="16,8 20,12 16,16" {...common} />
        </>
      )}
      {name === "more" && (
        <>
          <Circle cx="5" cy="12" r="1.4" fill={color} />
          <Circle cx="12" cy="12" r="1.4" fill={color} />
          <Circle cx="19" cy="12" r="1.4" fill={color} />
        </>
      )}
      {name === "menu" && (
        <>
          <Line x1="4" y1="6" x2="20" y2="6" {...common} />
          <Line x1="4" y1="12" x2="20" y2="12" {...common} />
          <Line x1="4" y1="18" x2="20" y2="18" {...common} />
        </>
      )}
      {name === "match" && (
        <>
          <Circle cx="12" cy="12" r="8.5" {...common} />
          <Line x1="7" y1="12" x2="17" y2="12" {...common} />
          <Line x1="12" y1="7" x2="12" y2="17" {...common} />
        </>
      )}
      {name === "scorecard" && (
        <>
          <Rect x="4" y="3" width="16" height="18" rx="2" {...common} />
          <Line x1="8" y1="8" x2="16" y2="8" {...common} />
          <Line x1="8" y1="12" x2="16" y2="12" {...common} />
          <Line x1="8" y1="16" x2="13" y2="16" {...common} />
        </>
      )}
      {name === "overs" && (
        <>
          <Line x1="4" y1="20" x2="21" y2="20" {...common} />
          <Rect x="5" y="13" width="3" height="5" rx="1" {...common} />
          <Rect x="11" y="9" width="3" height="9" rx="1" {...common} />
          <Rect x="17" y="5" width="3" height="13" rx="1" {...common} />
        </>
      )}
      {name === "comparison" && (
        <>
          <Polyline points="3,17 8,11 12,14 20,5" {...common} />
          <Polyline points="3,12 8,15 13,8 20,11" {...common} />
        </>
      )}
      {name === "balls" && (
        <>
          <Circle cx="8" cy="12" r="3" {...common} />
          <Circle cx="16" cy="12" r="3" {...common} />
        </>
      )}
      {name === "star" && <Path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" {...common} />}
      {name === "back" && <Polyline points="15,5 8,12 15,19" {...common} />}
      {name === "chevron" && <Polyline points="9,5 16,12 9,19" {...common} />}
      {name === "edit" && (
        <>
          <Path d="M5 19l3.8-.8L19 8l-3-3L5.8 15.2z" {...common} />
          <Line x1="13.8" y1="7.2" x2="16.8" y2="10.2" {...common} />
        </>
      )}
      {name === "switch" && (
        <>
          <Path d="M4 8h13" {...common} />
          <Polyline points="14,5 18,8 14,11" {...common} />
          <Path d="M20 16H7" {...common} />
          <Polyline points="10,13 6,16 10,19" {...common} />
        </>
      )}
      {name === "share" && (
        <>
          <Circle cx="6" cy="12" r="2.2" {...common} />
          <Circle cx="17.5" cy="6" r="2.2" {...common} />
          <Circle cx="17.5" cy="18" r="2.2" {...common} />
          <Line x1="8" y1="11" x2="15.5" y2="7" {...common} />
          <Line x1="8" y1="13" x2="15.5" y2="17" {...common} />
        </>
      )}
    </Svg>
  );
}
