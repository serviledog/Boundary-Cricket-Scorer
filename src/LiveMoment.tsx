import React from "react";
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { SurfaceView as View } from "./Surface";

/** Static event artwork; the viewer controls a short, disposable display timer. */
export function LiveMoment({ moment }: { moment: string }) {
  const wicket = moment === "WICKET!", six = moment === "SIX!", four = moment === "FOUR!";
  const accent = wicket ? "#FF5672" : six ? "#BD9BFF" : four ? "#65E6BC" : "#FFD36A";
  return <View accessible accessibilityRole="image" accessibilityLabel={`Latest delivery: ${moment}`} style={{ borderRadius: 16, overflow: "hidden", backgroundColor: "#101B29" }}>
    <Svg width="100%" height={116} viewBox="0 0 360 116">
      <Rect width={360} height={116} fill="#101B29" />
      <Path d="M-20 108L105 0H208L87 116Z" fill={accent} opacity={0.1} />
      <Path d="M184 116L288 0H318L214 116Z" fill={accent} opacity={0.12} />
      {[14, 29, 44, 59, 74, 89, 104].map((y, i) => <Line key={y} x1={240 + (i % 3) * 12} y1={y} x2={350} y2={y - 12} stroke={accent} opacity={0.25} strokeWidth={2} />)}
      <SvgText x={20} y={25} fill={accent} fontSize={10} fontWeight="700" letterSpacing={3}>MATCH MOMENT</SvgText>
      <SvgText x={18} y={83} fill="#FFFFFF" fontSize={Math.min(52, 240 / (moment.length * 0.65))} fontWeight="900" fontStyle="italic">{moment}</SvgText>
      {wicket ? <>
        <Rect x={287} y={53} width={6} height={44} rx={2} fill={accent} />
        <Rect x={299} y={53} width={6} height={44} rx={2} fill={accent} />
        <Path d="M314 94L328 57" stroke={accent} strokeWidth={6} strokeLinecap="round" />
        <Line x1={284} y1={46} x2={298} y2={40} stroke="#FFFFFF" strokeWidth={4} />
        <Line x1={309} y1={37} x2={322} y2={28} stroke="#FFFFFF" strokeWidth={4} />
        <Circle cx={330} cy={78} r={9} fill="#FFFFFF" />
      </> : <>
        <Path d="M275 88Q304 86 328 41" fill="none" stroke={accent} strokeWidth={4} strokeLinecap="round" />
        <Path d="M268 97Q308 97 339 49" fill="none" stroke={accent} strokeWidth={1} opacity={0.6} />
        <Circle cx={328} cy={41} r={12} fill={accent} />
        <Path d="M321 34L334 47" stroke="#101B29" strokeWidth={2} strokeDasharray="2 2" />
      </>}
      <Line x1={20} y1={105} x2={340} y2={105} stroke={accent} strokeWidth={2} />
    </Svg>
  </View>;
}
