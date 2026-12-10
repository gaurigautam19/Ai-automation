import "server-only";
import sharp from "sharp";
import { removeProductBackground } from "./remove-product-background";
import { groundProductOnScene } from "./surface-aware-composer";

export async function composeProductAdvertisement(
    productImage: Buffer,
    backgroundImage: Buffer,
    _rotation?: number
): Promise<Buffer> {

    if (
        !productImage.length ||
        !backgroundImage.length ||
        productImage.length > 20 * 1024 * 1024 ||
        backgroundImage.length > 20 * 1024 * 1024
    ) {
        throw new Error("Invalid product photography input.");
    }

    const cutout = await removeProductBackground(
        productImage
    );

    const photograph = await groundProductOnScene(
        cutout,
        backgroundImage
    );

    return sharp(photograph)
        .jpeg({ quality: 96 })
        .toBuffer();
}
