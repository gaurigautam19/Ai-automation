import sharp from "sharp";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function addAdvertisingTypography(
  image: Buffer,
  productTitle: string
): Promise<Buffer> {

  const title = productTitle.toLowerCase();

  const design =
    /aquaphor|baby|diaper/.test(title)
      ? {
          headline: "GENTLE CARE",
          subheadline: "FOR LITTLE ONES",
          color: "#FFFFFF",
          accent: "#DCEEFF"
        }
      : /cerave|moisturiz|lotion/.test(title)
      ? {
          headline: "EVERYDAY",
          subheadline: "SKINCARE ESSENTIALS",
          color: "#FFFFFF",
          accent: "#DCEEFF"
        }
      : /lipstick|makeup|blush|mascara/.test(title)
      ? {
          headline: "MAKE IT",
          subheadline: "YOUR SIGNATURE",
          color: "#FFFFFF",
          accent: "#FFE4D6"
        }
      : /sunscreen|sunblock|spf/.test(title)
      ? {
          headline: "HELLO SUNSHINE",
          subheadline: "YOUR DAILY SUN CARE",
          color: "#FFFFFF",
          accent: "#FFF1D0"
        }
      : {
          headline: "DISCOVER MORE",
          subheadline: "EVERYDAY ESSENTIALS",
          color: "#FFFFFF",
          accent: "#EEEEEE"
        };

  const svg = `
    <svg width="1080" height="1350">
      <defs>
        <linearGradient id="shade" x1="0" y1="0"
          x2="0" y2="1">
          <stop offset="0%" stop-color="#000000"
            stop-opacity="0.38"/>
          <stop offset="100%" stop-color="#000000"
            stop-opacity="0"/>
        </linearGradient>
      </defs>

      <rect width="1080" height="280"
        fill="url(#shade)"/>

      <text x="540" y="88"
        text-anchor="middle"
        font-family="Arial, sans-serif"
        font-size="24"
        letter-spacing="7"
        fill="${design.accent}">
        DAILUS RETAIL
      </text>

      <text x="540" y="165"
        text-anchor="middle"
        font-family="Arial, sans-serif"
        font-weight="700"
        font-size="56"
        letter-spacing="2"
        fill="${design.color}">
        ${escapeXml(design.headline)}
      </text>

      <text x="540" y="220"
        text-anchor="middle"
        font-family="Arial, sans-serif"
        font-size="34"
        letter-spacing="3"
        fill="${design.accent}">
        ${escapeXml(design.subheadline)}
      </text>
    </svg>
  `;

  return sharp(image)
    .composite([{ input: Buffer.from(svg) }])
    .jpeg({ quality: 96 })
    .toBuffer();
}
