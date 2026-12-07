import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: 32,
          height: 32,
          background: "#000",
          display: "flex",
          padding: 7,
          justifyContent: "space-between",
          alignContent: "space-between",
          flexWrap: "wrap",
        }}
      >
        <div style={{ width: 6, height: 6, background: "#E2301C" }} />
        <div style={{ width: 6, height: 6, background: "#fff" }} />
        <div style={{ width: 6, height: 6, background: "#666" }} />
        <div style={{ width: 6, height: 6, background: "#E2301C" }} />
      </div>
    ),
    size,
  );
}
