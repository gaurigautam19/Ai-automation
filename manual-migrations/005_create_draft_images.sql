CREATE TABLE IF NOT EXISTS draft_images (
    id SERIAL PRIMARY KEY,
    draft_id INTEGER NOT NULL
        REFERENCES drafts(id) ON DELETE CASCADE,
    image_id UUID NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (draft_id)
);

CREATE INDEX IF NOT EXISTS draft_images_image_id_idx
ON draft_images(image_id);
