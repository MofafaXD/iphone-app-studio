import { useMemo } from "react";
import { View } from "react-native";
import Svg, { Rect } from "react-native-svg";

import { palette, radius } from "@/lib/theme";

// A QR code is black on white in either appearance.
const ink = palette.light.foreground;
const paper = palette.light.background;

const CELLS = 25;

function inFinder(x: number, y: number): boolean {
  return (x < 8 && y < 8) || (x >= CELLS - 8 && y < 8) || (x < 8 && y >= CELLS - 8);
}

/** A QR-like pattern for the simulated BankID step; it encodes nothing. */
export function QrCode({ size = 176, seed = 7 }: { size?: number; seed?: number }) {
  const cell = size / CELLS;

  const cells = useMemo(() => {
    let state = seed * 2654435761;
    const next = () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 0xffffffff;
    };
    const filled: { x: number; y: number }[] = [];
    for (let y = 0; y < CELLS; y++) {
      for (let x = 0; x < CELLS; x++) {
        if (!inFinder(x, y) && next() > 0.52) filled.push({ x, y });
      }
    }
    return filled;
  }, [seed]);

  const finders = [
    { x: 0, y: 0 },
    { x: CELLS - 7, y: 0 },
    { x: 0, y: CELLS - 7 },
  ];

  return (
    <View
      style={{ padding: 12, borderRadius: radius.control, backgroundColor: paper }}
      accessible
      accessibilityRole="image"
      accessibilityLabel="QR-kod för BankID"
    >
      <Svg width={size} height={size}>
        {cells.map(({ x, y }) => (
          <Rect key={`${x}-${y}`} x={x * cell} y={y * cell} width={cell + 0.3} height={cell + 0.3} fill={ink} />
        ))}
        {finders.map(({ x, y }) => (
          <Rect
            key={`o-${x}-${y}`}
            x={(x + 0.5) * cell}
            y={(y + 0.5) * cell}
            width={6 * cell}
            height={6 * cell}
            rx={cell}
            stroke={ink}
            strokeWidth={cell}
            fill="none"
          />
        ))}
        {finders.map(({ x, y }) => (
          <Rect
            key={`i-${x}-${y}`}
            x={(x + 2) * cell}
            y={(y + 2) * cell}
            width={3 * cell}
            height={3 * cell}
            rx={cell * 0.6}
            fill={ink}
          />
        ))}
      </Svg>
    </View>
  );
}
