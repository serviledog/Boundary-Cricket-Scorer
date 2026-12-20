import React from "react";
const host = (name: string) =>
  function Host(props: any) {
    return React.createElement(name, props, props.children);
  };
const Svg = host("Svg");
export default Svg;
export const Circle = host("Circle"),
  Line = host("Line"),
  Path = host("Path"),
  Polyline = host("Polyline"),
  Rect = host("Rect"),
  Text = host("SvgText");

export const Image = host("SvgImage"),
  G = host("SvgG");
