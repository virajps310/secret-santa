import { ImageResponse } from "next/og";

const SIZES = [192, 512] as const;

export function generateStaticParams() {
  return SIZES.map((s) => ({ size: String(s) }));
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ size: string }> },
) {
  const { size: raw } = await ctx.params;
  const size = SIZES.find((s) => String(s) === raw);
  if (!size) return new Response("Not found", { status: 404 });

  const box = size * 0.5; // gift box stays inside the maskable safe zone
  const ribbon = box * 0.18;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #0d1426, #070b16)",
        }}
      >
        <div
          style={{
            position: "relative",
            display: "flex",
            width: box,
            height: box,
            borderRadius: box * 0.12,
            background: "linear-gradient(135deg, #ee2737, #b3121f)",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: (box - ribbon) / 2,
              top: 0,
              width: ribbon,
              height: box,
              background: "#f6c453",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: (box - ribbon) / 2,
              left: 0,
              width: box,
              height: ribbon,
              background: "#f6c453",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: box / 2 - ribbon * 1.6,
              top: -ribbon * 1.4,
              width: ribbon * 3.2,
              height: ribbon * 2,
              borderRadius: ribbon,
              background: "#1fa463",
            }}
          />
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
