import React, { useRef, useState } from "react";
import Svg, { Image, Path, Rect, Text, G } from "react-native-svg";
import { Button, Card, Label } from "./ui";
import { qrPath } from "./parentLinks";
import { shareDirectoryPoster } from "./matchFiles";

export function DirectoryPoster({
  title,
  code,
  url,
  onClose,
}: {
  title: string;
  code: string;
  url: string;
  onClose: () => void;
}) {
  const svg = useRef<Svg>(null),
    [loaded, setLoaded] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const qr = qrPath(url);
  const lines = title
    .match(/.{1,34}(?:\s|$)|\S{1,34}/g)
    ?.map((s) => s.trim())
    .slice(0, 3) ?? [title];
  async function share(format: "pdf" | "png") {
    if (!loaded || busy || !svg.current) return;
    setBusy(true);
    setError("");
    try {
      const png = await new Promise<string>((resolve, reject) => {
        const timeout = setTimeout(
          () =>
            reject(Error("Could not prepare the poster. Please try again.")),
          20000,
        );
        svg.current!.toDataURL(
          (data) => {
            clearTimeout(timeout);
            resolve(data);
          },
          { width: 2480, height: 3508 },
        );
      });
      await shareDirectoryPoster(code, png, format);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card>
      <Label large>Parent viewing poster</Label>
      <Svg
        ref={svg}
        width="100%"
        height={424}
        viewBox="0 0 595 842"
        accessibilityLabel="Boundary Cricket parent viewing poster"
      >
        <Rect width={595} height={842} fill="#FFFFFF" />
        <Rect width={595} height={12} fill="#087F8C" />
        <Image
          href={require("../assets/branding/app-logo-v2.png")}
          x={34}
          y={28}
          width={90}
          height={90}
          preserveAspectRatio="xMidYMid meet"
          onLoad={() => setLoaded(true)}
        />
        <Text
          x={140}
          y={65}
          fontFamily="sans-serif"
          fontSize={27}
          fontWeight="bold"
          fill="#14283D"
        >
          BOUNDARY
        </Text>
        <Text
          x={140}
          y={94}
          fontFamily="sans-serif"
          fontSize={22}
          fill="#087F8C"
        >
          CRICKET
        </Text>
        <Rect
          x={448}
          y={30}
          width={112}
          height={90}
          rx={5}
          fill="white"
          stroke="#9AA8AF"
          strokeDasharray="4 4"
        />
        <Text
          x={504}
          y={67}
          textAnchor="middle"
          fontFamily="sans-serif"
          fontSize={12}
          fill="#657780"
        >
          School badge
        </Text>
        <Text
          x={504}
          y={85}
          textAnchor="middle"
          fontFamily="sans-serif"
          fontSize={11}
          fill="#657780"
        >
          Place here
        </Text>
        <Text
          x={297.5}
          y={164}
          textAnchor="middle"
          fontFamily="sans-serif"
          fontSize={31}
          fontWeight="bold"
          fill="#14283D"
        >
          FOLLOW THE MATCH
        </Text>
        {lines.map((line, i) => (
          <Text
            key={i}
            x={297.5}
            y={199 + i * 23}
            textAnchor="middle"
            fontFamily="sans-serif"
            fontSize={18}
            fill="#14283D"
          >
            {line}
          </Text>
        ))}
        <G transform={`translate(147.5 266) scale(${300 / qr.size})`}>
          <Rect width={qr.size} height={qr.size} fill="white" />
          <Path d={qr.path} fill="#000000" />
        </G>
        <Text
          x={297.5}
          y={591}
          textAnchor="middle"
          fontFamily="sans-serif"
          fontSize={25}
          fontWeight="bold"
          fill="#087F8C"
        >
          {code.toUpperCase()}
        </Text>
        <Text
          x={297.5}
          y={619}
          textAnchor="middle"
          fontFamily="sans-serif"
          fontSize={Math.min(12, 530 / url.length / 0.55)}
          fill="#14283D"
        >
          {url}
        </Text>
        {[
          "1. Scan the QR code with your phone camera.",
          "2. Open the link and choose a match.",
          "3. Filter by age group to find your team.",
        ].map((line, i) => (
          <Text
            key={line}
            x={48}
            y={664 + i * 26}
            fontFamily="sans-serif"
            fontSize={15}
            fill="#14283D"
          >
            {line}
          </Text>
        ))}
        <Text
          x={297.5}
          y={758}
          textAnchor="middle"
          fontFamily="sans-serif"
          fontSize={12}
          fill="#657780"
        >
          Or enter the code on the Boundary Cricket website.
        </Text>
        <Text
          x={297.5}
          y={782}
          textAnchor="middle"
          fontFamily="sans-serif"
          fontSize={12}
          fill="#657780"
        >
          No parent account needed. Only published matches appear.
        </Text>
        <Rect x={0} y={811} width={595} height={31} fill="#087F8C" />
        <Text
          x={297.5}
          y={832}
          textAnchor="middle"
          fontFamily="sans-serif"
          fontSize={12}
          fill="#FFFFFF"
        >
          Keep this poster - your link stays the same for future matches.
        </Text>
      </Svg>
      {!!error && <Label>{error}</Label>}
      <Button
        title="Share poster · PDF"
        disabled={!loaded || busy}
        onPress={() => void share("pdf")}
      />
      <Button
        title="Share poster · PNG"
        secondary
        disabled={!loaded || busy}
        onPress={() => void share("png")}
      />
      <Button
        title="Close poster"
        secondary
        disabled={busy}
        onPress={onClose}
      />
    </Card>
  );
}
