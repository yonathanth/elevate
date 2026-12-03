/*
 * Source of src/app/opengraph-image.jpg, the link-preview card.
 *
 * Not served: ImageResponse can only make PNG, and the photo makes that 1.4 MB, too big
 * for WhatsApp previews. To change the card: copy this file to src/app/opengraph-image.tsx,
 * move the .jpg aside, open http://localhost:3000/opengraph-image in the dev server, save it,
 * convert it to JPEG (quality ~82, ~100 KB) as src/app/opengraph-image.jpg, then delete the
 * copied .tsx again. The background is public/og-photo.jpg (hero photo cropped to 1200x630).
 */
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { SITE } from "@/lib/site";

/*
 * The picture shown when a link to the site is shared (WhatsApp, Telegram, Facebook,
 * X, LinkedIn...). Generated once at build time from the hero photo and the logo.
 * Every page uses it unless a page sets its own.
 */

export const alt = "Elevate Gym, the biggest gym in Ethiopia and East Africa, at Mount Moriah Mall in Ayat, Addis Ababa";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const GREEN = "#06E30D";

// The Elevate mark, in its own coordinate space (see public/logo-mark.svg).
const MARK = [
  "119,648 681,94 791,202 119,859",
  "119,964 846,248 1192,588 1192,807 845,448 195,1090 119,1090",
  "725,658 833,554 1192,911 1192,1122",
];

export default async function Image() {
  // The hero photo cropped to 1200 x 630 (public/og-photo.jpg, ~100 KB), so the card
  // stays small and loads fast in chats.
  const photo = await readFile(join(process.cwd(), "public", "og-photo.jpg"));
  const photoSrc = `data:image/jpeg;base64,${photo.toString("base64")}`;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#070907" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain <img> */}
        <img src={photoSrc} width={size.width} height={size.height} alt="" style={{ position: "absolute", top: 0, left: 0, width: size.width, height: size.height }} />
        {/* Darker on the left so the words read; the lift stays visible on the right. */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: size.width,
            height: size.height,
            display: "flex",
            backgroundImage: "linear-gradient(90deg, rgba(7,9,7,0.97) 0%, rgba(7,9,7,0.9) 42%, rgba(7,9,7,0.35) 75%, rgba(7,9,7,0.15) 100%)",
          }}
        />
        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "64px 72px",
            width: "100%",
            height: "100%",
            color: "#f4f6f4",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
            <svg width="72" height="69" viewBox="119 94 1073 1028">
              {MARK.map((points) => (
                <polygon key={points} points={points} fill={GREEN} />
              ))}
            </svg>
            <div style={{ display: "flex", fontSize: 44, letterSpacing: 6, fontWeight: 700 }}>ELEVATE</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 760 }}>
            <div style={{ display: "flex", fontSize: 76, lineHeight: 1.02, letterSpacing: -1.5, fontWeight: 700 }}>
              The biggest gym in Ethiopia
            </div>
            <div style={{ display: "flex", fontSize: 32, color: "#c9d1c9" }}>
              3,612 m² of training floor · Open 24/7
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 28, color: "#c9d1c9" }}>
            <div style={{ display: "flex", width: 12, height: 12, borderRadius: 6, background: GREEN }} />
            <div style={{ display: "flex" }}>Mount Moriah Mall, Ayat, Addis Ababa</div>
            <div style={{ display: "flex", color: "#7f8a7f" }}>·</div>
            {/* Capitals: in lower case the l of "plc" reads as an i at this size. */}
            <div style={{ display: "flex", color: GREEN, letterSpacing: 1 }}>{SITE.domain.toUpperCase()}</div>
          </div>
        </div>
      </div>
    ),
    size
  );
}
