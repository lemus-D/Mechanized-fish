-- Videos compiled from external platforms. We store only IDs and metadata;
-- playback always goes through the platform's official embedded player.
CREATE TABLE IF NOT EXISTS videos (
  id               BIGSERIAL PRIMARY KEY,
  platform         TEXT        NOT NULL,              -- 'youtube' (later: 'tiktok', 'instagram', ...)
  external_id      TEXT        NOT NULL,              -- the platform's own video ID
  language         TEXT        NOT NULL,              -- spoken language, ISO 639-1 ('en', 'es')
  title            TEXT        NOT NULL,
  creator_name     TEXT,
  creator_url      TEXT,
  source_url       TEXT        NOT NULL,              -- link back to the original video
  thumbnail_url    TEXT,
  duration_seconds INTEGER,
  has_captions     BOOLEAN     NOT NULL DEFAULT false, -- creator-uploaded captions exist
  published_at     TIMESTAMPTZ,
  is_active        BOOLEAN     NOT NULL DEFAULT true,  -- false once removed / no longer embeddable
  ingested_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  refreshed_at     TIMESTAMPTZ NOT NULL DEFAULT now(), -- last time metadata was re-checked at the source
  UNIQUE (platform, external_id)
);

CREATE INDEX IF NOT EXISTS videos_feed_idx ON videos (language, is_active);
CREATE INDEX IF NOT EXISTS videos_refresh_idx ON videos (refreshed_at) WHERE is_active;
