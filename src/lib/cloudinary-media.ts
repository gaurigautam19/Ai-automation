import "server-only";

import { createHash } from "node:crypto";
import sharp from "sharp";

export interface CloudinaryMediaResult {
    publicId: string;
    secureUrl: string;
    width: number;
    height: number;
    format: string;
    bytes: number;
}

function required(name: string): string {

    const value = process.env[name]?.trim();

    if (!value) {
        throw new Error(name + " is not configured.");
    }

    return value;
}

export async function uploadPublishingImage(
    image: Buffer,
    draftId: string | number
): Promise<CloudinaryMediaResult> {

    if (
        process.env.PUBLISHING_ENABLED !== "true" ||
        process.env.OWNER_AUTH_ENABLED !== "true" ||
        process.env.NODE_ENV !== "production"
    ) {
        throw new Error(
            "Cloudinary publishing upload is disabled."
        );
    }

    const cloud = required("CLOUDINARY_CLOUD_NAME");
    const key = required("CLOUDINARY_API_KEY");
    const secret = required("CLOUDINARY_API_SECRET");

    if (!/^[a-zA-Z0-9_-]+$/.test(cloud)) {
        throw new Error("Invalid Cloudinary Cloud Name.");
    }

    const safeId = String(draftId);

    if (!/^[a-zA-Z0-9_-]+$/.test(safeId)) {
        throw new Error("Invalid draft identifier.");
    }

    if (!image.length || image.length > 20000000) {
        throw new Error("Invalid image size.");
    }

    // Preserve the approved creative's appearance.
    // Only normalize the delivery format.

    const prepared = await sharp(image, {
        limitInputPixels: 25000000
    })
        .rotate()
        .flatten({ background: "#FFFFFF" })
        .toColourspace("srgb")
        .jpeg({ quality: 96 })
        .toBuffer();

    const metadata = await sharp(prepared).metadata();

    if (!metadata.width || !metadata.height) {
        throw new Error("Invalid image dimensions.");
    }

    const ratio = metadata.width / metadata.height;

    if (ratio < 0.8 || ratio > 1.91) {
        throw new Error(
            "Image aspect ratio is outside configured publishing limits."
        );
    }

    if (prepared.length > 8000000) {
        throw new Error("Publishing image exceeds size limit.");
    }

    const fingerprint = createHash("sha256")
        .update(prepared)
        .digest("hex")
        .slice(0, 16);

    const publicId =
        "dailus-publishing/draft-" +
        safeId + "-" + fingerprint;

    const timestamp = String(
        Math.floor(Date.now() / 1000)
    );

    const signedFields: Record<string, string> = {
        overwrite: "false",
        public_id: publicId,
        timestamp
    };

    const signingInput = Object.keys(signedFields)
        .sort()
        .map(name => name + "=" + signedFields[name])
        .join("&");

    const signature = createHash("sha256")
        .update(signingInput + secret)
        .digest("hex");

    const form = new FormData();

    form.append(
        "file",
        new Blob(
            [new Uint8Array(prepared)],
            { type: "image/jpeg" }
        ),
        "draft-" + safeId + ".jpg"
    );

    form.append("api_key", key);
    form.append("signature", signature);

    for (const [name, value] of Object.entries(signedFields)) {
        form.append(name, value);
    }

    const response = await fetch(
        "https://api.cloudinary.com/v1_1/" +
        cloud + "/image/upload",
        {
            method: "POST",
            body: form,
            redirect: "error",
            cache: "no-store",
            signal: AbortSignal.timeout(60000)
        }
    );

    if (!response.ok) {
        throw new Error(
            "Cloudinary upload failed: HTTP " +
            response.status
        );
    }

    const result = await response.json();

    if (
        typeof result.secure_url !== "string" ||
        typeof result.public_id !== "string" ||
        result.public_id !== publicId
    ) {
        throw new Error("Invalid Cloudinary upload response.");
    }

    const url = new URL(result.secure_url);

    if (
        url.protocol !== "https:" ||
        url.hostname !== "res.cloudinary.com" ||
        url.username ||
        url.password ||
        !url.pathname.startsWith(
            "/" + cloud + "/image/upload/"
        )
    ) {
        throw new Error("Unexpected Cloudinary delivery URL.");
    }

    console.log("[CLOUDINARY] Image upload successful.");
    console.log("[CLOUDINARY] Draft:", safeId);

    return {
        publicId: result.public_id,
        secureUrl: result.secure_url,
        width: Number(result.width),
        height: Number(result.height),
        format: String(result.format),
        bytes: Number(result.bytes)
    };
}
// CLOUDINARY_REEL_UPLOAD_V1

export async function uploadPublishingVideo(
    video: Buffer,
    draftId: string | number
): Promise<CloudinaryMediaResult> {

    if (
        process.env.PUBLISHING_ENABLED !== "true" ||
        process.env.OWNER_AUTH_ENABLED !== "true" ||
        process.env.NODE_ENV !== "production"
    ) {
        throw new Error("Video publishing upload is disabled.");
    }

    const cloud = required("CLOUDINARY_CLOUD_NAME");
    const key = required("CLOUDINARY_API_KEY");
    const secret = required("CLOUDINARY_API_SECRET");

    if (!/^[a-zA-Z0-9_-]+$/.test(cloud)) {
        throw new Error("Invalid Cloudinary cloud name.");
    }

    const safeId = String(draftId);

    if (!/^[a-zA-Z0-9_-]+$/.test(safeId)) {
        throw new Error("Invalid draft identifier.");
    }

    if (video.length < 12 || video.length > 50000000) {
        throw new Error("Invalid Reel video size.");
    }

    if (video.toString("ascii", 4, 8) !== "ftyp") {
        throw new Error("Invalid MP4 video header.");
    }

    const fingerprint = createHash("sha256")
        .update(video)
        .digest("hex")
        .slice(0, 16);

    const publicId =
        "dailus-publishing/reel-" +
        safeId + "-" + fingerprint;

    const signedFields: Record<string, string> = {
        overwrite: "false",
        public_id: publicId,
        timestamp: String(Math.floor(Date.now() / 1000))
    };

    const signingInput = Object.keys(signedFields)
        .sort()
        .map(name => name + "=" + signedFields[name])
        .join("&");

    const signature = createHash("sha256")
        .update(signingInput + secret)
        .digest("hex");

    const form = new FormData();

    form.append(
        "file",
        new Blob(
            [new Uint8Array(video)],
            { type: "video/mp4" }
        ),
        "reel-" + safeId + ".mp4"
    );

    form.append("api_key", key);
    form.append("signature", signature);

    for (const [name, value] of Object.entries(signedFields)) {
        form.append(name, value);
    }

    const response = await fetch(
        "https://api.cloudinary.com/v1_1/" +
        cloud + "/video/upload",
        {
            method: "POST",
            body: form,
            redirect: "error",
            cache: "no-store",
            signal: AbortSignal.timeout(180000)
        }
    );

    if (!response.ok) {
        throw new Error(
            "Cloudinary video upload failed: HTTP " +
            response.status
        );
    }

    const result = await response.json();

    if (
        typeof result.secure_url !== "string" ||
        result.public_id !== publicId ||
        result.resource_type !== "video" ||
        result.format !== "mp4"
    ) {
        throw new Error("Invalid Cloudinary video response.");
    }

    const url = new URL(result.secure_url);

    if (
        url.protocol !== "https:" ||
        url.hostname !== "res.cloudinary.com" ||
        url.username ||
        url.password ||
        !url.pathname.startsWith(
            "/" + cloud + "/video/upload/"
        )
    ) {
        throw new Error("Invalid Cloudinary video delivery URL.");
    }

    console.log("[CLOUDINARY] Reel upload successful.");
    console.log("[CLOUDINARY] Draft:", safeId);

    return {
        publicId: result.public_id,
        secureUrl: result.secure_url,
        width: Number(result.width),
        height: Number(result.height),
        format: String(result.format),
        bytes: Number(result.bytes)
    };
}