import "server-only";

import { pinterestRead } from "./pinterest-client";
import {
    listPinterestBoardPins,
    searchPinterestBoardPins
} from "./pinterest-research";

type PinterestBoard = {
    id: string;
    name: string;
    description?: string;
    pin_count?: number;
};

type ResearchProduct = {
    title: string;
    vendor?: string;
    description?: string;
    productType?: string;
};

const categorySignals: Record<string, string[]> = {

    "fragrance": [
        "perfume", "fragrance", "cologne", "parfum",
        "eau de parfum", "eau de toilette", "body mist", "oud"
    ],

    "skincare": [
        "skincare", "skin care", "facial", "moisturizer",
        "cleanser", "retinol", "niacinamide", "sunscreen",
        "face cream", "face mask", "toner", "serum"
    ],

    "haircare": [
        "haircare", "hair care", "shampoo", "conditioner",
        "scalp", "dandruff", "keratin", "hair oil", "hair mask"
    ],

    "lip care": [
        "lip balm", "lip treatment", "lip mask",
        "lip scrub", "lip care", "chapstick"
    ],

    "bath body": [
        "body wash", "body lotion", "body cream",
        "body scrub", "soap", "shower gel", "body butter"
    ],

    "makeup cosmetics": [
        "makeup", "cosmetics", "lipstick", "foundation",
        "mascara", "eyeliner", "blush", "concealer", "eyeshadow"
    ],

    "eye care": [
        "eye cream", "eye serum", "eye mask",
        "eye gel", "eye care", "under eye"
    ],

    "beauty tools accessories": [
        "makeup brush", "beauty sponge", "mirror",
        "manicure", "pedicure", "hair brush", "eyelash curler"
    ],

    "vitamins minerals": [
        "vitamin", "vitamins", "multivitamin",
        "magnesium", "zinc", "calcium", "iron",
        "selenium", "potassium", "vitamin d3"
    ],

    "collagen beauty supplements": [
        "collagen", "collagen peptides", "biotin",
        "neocell", "beauty supplement", "hair skin nails"
    ],

    "fish oil omega supplements": [
        "fish oil", "omega 3", "omega 6",
        "omega 9", "krill oil", "epa", "dha", "cod liver oil"
    ],

    "gut health digestion": [
        "probiotic", "probiotics", "prebiotic",
        "digestive enzyme", "digestive enzymes",
        "fiber", "digestion", "psyllium"
    ],

    "herbal natural supplements": [
        "ashwagandha", "berberine", "turmeric",
        "curcumin", "mushroom", "moringa", "spirulina",
        "herbal", "ginseng", "propolis", "milk thistle"
    ],

    "anti aging antioxidants": [
        "nmn", "nad", "nad plus", "coq10",
        "ubiquinol", "glutathione", "resveratrol",
        "antioxidant", "longevity"
    ],

    "men s health": [
        "men", "mens", "male", "prostate",
        "men s health", "men s multivitamin"
    ],

    "women s health": [
        "women", "womens", "female", "prenatal",
        "menopause", "inositol", "postnatal"
    ],

    "general health wellness": [
        "sleep", "melatonin", "joint health",
        "brain health", "cognitive", "immune",
        "immunity", "glucosamine", "chondroitin"
    ],

    "sports nutrition": [
        "whey", "protein powder", "casein",
        "mass gainer", "protein bar", "plant protein"
    ],

    "sports performance recovery": [
        "creatine", "pre workout", "bcaa", "eaa",
        "amino acids", "citrulline", "arginine",
        "nitric oxide", "electrolytes", "recovery"
    ],

    "fitness accessories": [
        "shaker", "water bottle", "fitness belt",
        "lifting strap", "resistance band", "gym gloves"
    ],

    "watches accessories": [
        "watch", "watches", "timex", "casio",
        "chronograph", "wristwatch", "jewelry"
    ],

    "personal care": [
        "deodorant", "toothpaste", "oral care",
        "hygiene", "shaving", "mouthwash"
    ],

    "home lifestyle": [
        "home", "kitchen", "household", "decor"
    ]
};

const boardAliases: Record<string, string> = {
    "watch": "watches accessories",
    "watches": "watches accessories",
    "wristwatches": "watches accessories",
    "skin care": "skincare",
    "hair care": "haircare",
    "perfume": "fragrance",
    "perfumes": "fragrance",
    "fragrances": "fragrance",
    "cosmetics": "makeup cosmetics",
    "makeup": "makeup cosmetics",
    "vitamins": "vitamins minerals",
    "collagen": "collagen beauty supplements",
    "omega 3": "fish oil omega supplements",
    "probiotics": "gut health digestion",
    "sports supplements": "sports nutrition"
};

function normalize(value: string): string {
    return value.toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

function scoreTerms(
    text: string,
    terms: string[]
): number {

    const normalized = " " + normalize(text) + " ";

    return terms.reduce((score, term) =>
        score + (
            normalized.includes(
                " " + normalize(term) + " "
            ) ? 1 : 0
        ),
        0
    );
}

export async function discoverProductResearch(
    product: ResearchProduct
) {

    if (process.env.PINTEREST_ENABLED !== "true") {
        return {
            board: null,
            matches: [],
            totalPins: 0
        };
    }

    const result = await pinterestRead("boards");

    const boards: PinterestBoard[] =
        result.items || [];

    if (!boards.length) {
        return {
            board: null,
            matches: [],
            totalPins: 0
        };
    }

    const ranked = boards.map(board => {

        const normalizedName = normalize(board.name);
        const boardName = boardAliases[normalizedName] || normalizedName;

        const signals = Object.entries(categorySignals)
            .filter(([category]) =>
                category === boardName
            )
            .flatMap(([, words]) => words);

        const terms = [...new Set([
            ...boardName.split(" ").filter(
                word => word.length >= 3 && !["health", "care", "supplements", "accessories", "general", "beauty", "wellness", "sports"].includes(word)
            ),
            ...signals
        ])];

        const score =
            scoreTerms(product.title, terms) * 5 +
            scoreTerms(product.productType || "", terms) * 4 +
            scoreTerms(
                (product.description || "").slice(0, 1500),
                terms
            );

        return { board, score, terms };
    });

    ranked.sort((a, b) => b.score - a.score);

    const selected =
        ranked.find(item => item.score > 0) ||
        ranked.find(item =>
            normalize(item.board.name) === "dailu retail"
        );

    if (!selected) {
        return {
            board: null,
            matches: [],
            totalPins: 0
        };
    }

    console.log(
        "[PINTEREST RESEARCH] Product:",
        product.title
    );

    console.log(
        "[PINTEREST RESEARCH] Selected board:",
        selected.board.name
    );

    const pins = await listPinterestBoardPins(
        selected.board.id
    );

    const query = [
        product.title,
        product.productType || "",
        selected.board.name,
        ...selected.terms
    ].join(" ");

    const matches = searchPinterestBoardPins(
        pins,
        query
    );

    return {
        board: {
            id: selected.board.id,
            name: selected.board.name
        },
        matches,
        totalPins: pins.length
    };
}
