import { SurfaceView as View } from "./Surface";
import React from "react";
import Svg, { Path } from "react-native-svg";
import { qrPath } from "./parentLinks";
export { parentMatchLink } from "./parentLinks";
import { Label } from "./ui";

export function ParentLink({ url }: { url: string }) {
  const qr = qrPath(url);
  return (
    <View style={{ alignItems: "center", gap: 10, paddingVertical: 10 }}>
      <Svg
        accessibilityLabel="Parent link QR code"
        width={220}
        height={220}
        viewBox={`0 0 ${qr.size} ${qr.size}`}
        style={{ backgroundColor: "#FFFFFF" }}
      >
        <Path d={qr.path} fill="#000000" />
      </Svg>
      <Label>{url}</Label>
      <Label muted>
        Scan with a phone camera. Parents do not need an account.
      </Label>
    </View>
  );
}
