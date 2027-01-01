import { createHash, randomBytes } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readdir, rename, rm, stat, statfs, utimes } from "node:fs/promises";
import { join } from "node:path";
import {
  YtDlpArtifactResponseSchema,
  INSTAGRAM_ARTIFACT_BYTES,
  X_ARTIFACT_BYTES,
  type YtDlpArtifactRequest,
  type YtDlpArtifactResponse
} from "@tikdd/contracts";
import { reviewedYtDlpThumbnailUrl } from "./normalize";
import { buildYtDlpPlatformArgs } from "./cli";

export const MAXIMUM_ARTIFACT_BYTES = 300 * 1_024 * 1_024;
export const MAXIMUM_ARTIFACT_STORE_BYTES = 1_024 * 1_024 * 1_024;
export const MINIMUM_FREE_BYTES = 512 * 1_024 * 1_024;
export const ARTIFACT_TTL_MS = 15 * 60_000;

export class ArtifactCapacityError extends Error {}
export class ArtifactValidationError extends Error {}

export type ArtifactProcessRunner = (
  command: string,
  args: readonly string[],
  timeoutMs: number,
  signal?: AbortSignal
) => Promise<string>;

interface ArtifactMetadata {
  sourceId?: unknown;
  title?: unknown;
  author?: unknown;
  durationSeconds?: unknown;
  extractor?: unknown;
  thumbnail?: unknown;
  width?: unknown;
  height?: unknown;
}

const safeText = (value: unknown, fallback: string, maximum: number) =>
  (typeof value === "string" && value.trim() ? value.trim() : fallback).slice(0, maximum);
const safeNumber = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;

async function sha256(path: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk as Buffer);
  return hash.digest("hex");
}

function validateMediaProbe(output: string) {
  let probe: { streams?: unknown; format?: { format_name?: unknown } } | null;
  try {
    probe = JSON.parse(output);
  } catch {
    throw new ArtifactValidationError("The prepared artifact metadata is invalid.");
  }
  const streams = Array.isArray(probe?.streams) ? probe.streams : [];
  const video = streams.find((stream) => stream?.codec_type === "video" && !stream.disposition?.attached_pic);
  const hasAudio = streams.some((stream) => stream?.codec_type === "audio");
  const formats = probe?.format?.format_name;
  if (!video || !hasAudio || typeof formats !== "string" ||
      !formats.split(",").some((name) => ["mov", "mp4", "m4a", "3gp", "3g2", "mj2"].includes(name))) {
    throw new ArtifactValidationError("The prepared artifact is not a complete MP4 video.");
  }
  return {width:safeNumber(video.width),height:safeNumber(video.height)};
}

export class YtDlpArtifactStore {
  private active = false;
  constructor(
    private readonly root: string,
    private readonly run: ArtifactProcessRunner,
    private readonly command = "yt-dlp",
    private readonly now: () => number = Date.now,
    private readonly idFactory: () => string = () => randomBytes(16).toString("hex")
  ) {}

  async cleanup(): Promise<void> {
    await mkdir(this.root, { recursive: true, mode: 0o700 });
    const cutoff = this.now() - ARTIFACT_TTL_MS;
    for (const entry of await readdir(this.root, { withFileTypes: true })) {
      if (!/^yta_[a-f0-9]{32}\.mp4$/.test(entry.name) && !/^\.work-[a-f0-9]{32}$/.test(entry.name)) continue;
      const path = join(this.root, entry.name);
      const details = await stat(path);
      if (details.mtimeMs <= cutoff) await rm(path, { recursive: entry.isDirectory(), force: true });
    }
  }

  private async assertCapacity(): Promise<void> {
    let total = 0;
    for (const entry of await readdir(this.root, { withFileTypes: true })) {
      if (!entry.isFile() || !/^yta_[a-f0-9]{32}\.mp4$/.test(entry.name)) continue;
      total += (await stat(join(this.root, entry.name))).size;
    }
    const filesystem = await statfs(this.root);
    const available = Number(filesystem.bavail) * Number(filesystem.bsize);
    if (total > MAXIMUM_ARTIFACT_STORE_BYTES - MAXIMUM_ARTIFACT_BYTES ||
        available < MINIMUM_FREE_BYTES + MAXIMUM_ARTIFACT_BYTES) {
      throw new ArtifactCapacityError("The artifact store has no safe capacity.");
    }
  }

  async prepare(input: YtDlpArtifactRequest & { signal?: AbortSignal }): Promise<YtDlpArtifactResponse> {
    if (this.active) throw new ArtifactCapacityError("The artifact runner is busy.");
    const suffix = this.idFactory();
    if (!/^[a-f0-9]{32}$/.test(suffix)) throw new Error("The artifact id factory returned an invalid value.");
    this.active = true;
    const id = `yta_${suffix}`;
    const work = join(this.root, `.work-${suffix}`);
    const finalPath = join(this.root, `${id}.mp4`);
    const deadline = this.now() + input.deadlineMs;
    try {
      await this.cleanup();
      await this.assertCapacity();
      await mkdir(work, { mode: 0o700 });
      const outputTemplate = join(work, "media.%(ext)s");
      const reel = input.platform === "instagram";
      const tweet = input.platform === "x";
      const ok = input.platform === "odnoklassniki";
      const maximumBytes = ok ? 48_000_000 : tweet ? X_ARTIFACT_BYTES : reel ? INSTAGRAM_ARTIFACT_BYTES : MAXIMUM_ARTIFACT_BYTES;
      const format = tweet
        ? `b[ext=mp4][protocol=https][height<=?${input.maximumHeight}][filesize<=?${maximumBytes}]`
        : reel
        ? `bv[ext=mp4][protocol=https][height<=${input.maximumHeight}][width<=1080]+ba[ext=m4a][protocol=https]`
        : `bv*[height<=${input.maximumHeight}][ext=mp4]+ba[ext=m4a]/b[height<=${input.maximumHeight}][ext=mp4]/bv*[height<=${input.maximumHeight}]+ba/b[height<=${input.maximumHeight}]`;
      const printed = "after_move:{\"sourceId\":%(id)j,\"title\":%(title)j,\"author\":%(uploader)j,\"durationSeconds\":%(duration)j,\"extractor\":%(extractor_key)j,\"thumbnail\":%(thumbnail)j,\"width\":%(width)j,\"height\":%(height)j}";
      const stdout = ok ? await this.run("python3", [
        "-B", "scripts/okru-qualification.py", "--artifact", input.url, join(work, "media.mp4")
      ], input.deadlineMs, input.signal) : await this.run(this.command, [
        "--ignore-config", "--no-config-locations", "--no-playlist", "--no-cache-dir",
        "--quiet", "--no-warnings", "--no-simulate", "--socket-timeout", "10", "--js-runtimes", "node",
        ...buildYtDlpPlatformArgs(input.platform),
        "--output-na-placeholder", "null",
        ...(input.platform === "streamable" || reel || tweet ? [
          "--retries", "0", "--fragment-retries", "0", "--extractor-retries", "0"
        ] : []),
        "--max-filesize", String(maximumBytes), "--format", format,
        "--merge-output-format", "mp4", "--remux-video", "mp4", "--output", outputTemplate,
        "--print", printed, "--", input.url
      ], input.deadlineMs, input.signal);
      const metadata = JSON.parse(stdout.trim().split(/\r?\n/).at(-1) ?? "{}") as ArtifactMetadata;
      const preparedPath = join(work, "media.mp4");
      const details = await stat(preparedPath);
      if (!details.isFile() || details.size <= 0 || details.size > maximumBytes) {
        throw new ArtifactValidationError("The prepared artifact size is invalid.");
      }
      if (reel && (metadata.extractor !== "Instagram" || !safeNumber(metadata.height) ||
          Number(metadata.height) > input.maximumHeight || !safeNumber(metadata.width) || Number(metadata.width) > 1080)) {
        throw new ArtifactValidationError("The Reel extractor or dimensions are invalid.");
      }
      if (tweet && metadata.extractor !== "Twitter") throw new ArtifactValidationError("Invalid X extractor.");
      if (input.platform === "streamable" || input.platform === "youtube" || reel || tweet || ok) {
        const remaining = deadline - this.now();
        if (remaining <= 0) throw new Error("Artifact preparation timed out.");
        const dimensions = validateMediaProbe(await this.run("ffprobe", [
          "-v", "error", "-protocol_whitelist", "file",
          "-show_entries", "stream=codec_type,width,height:stream_disposition=attached_pic:format=format_name",
          "-of", "json", preparedPath
        ], Math.min(10_000, remaining), input.signal));
        if (tweet || ok) {
          if (!dimensions.height || dimensions.height > input.maximumHeight || !dimensions.width) {
            throw new ArtifactValidationError("Invalid video dimensions.");
          }
          metadata.height = dimensions.height;
          metadata.width = dimensions.width;
        }
      }
      input.signal?.throwIfAborted();
      const checksum = await sha256(preparedPath);
      const committedAt = this.now();
      const height = safeNumber(metadata.height);
      const width = safeNumber(metadata.width);
      const response = YtDlpArtifactResponseSchema.parse({
        platform: input.platform,
        sourceId: safeText(metadata.sourceId, "media", 200).replace(/[^A-Za-z0-9._-]/g, "_") || "media",
        title: safeText(metadata.title, "Public video", 500),
        author: typeof metadata.author === "string" ? metadata.author.slice(0, 200) : null,
        thumbnailUrl: reviewedYtDlpThumbnailUrl(input.platform, metadata.thumbnail),
        durationSeconds: safeNumber(metadata.durationSeconds),
        isLive: false,
        extractor: safeText(metadata.extractor, input.platform, 100),
        artifact: {
          id, container: "mp4", mimeType: "video/mp4",
          quality: reel ? `${Math.min(width!,height!)}p` :
            height ? `${Math.min(height, input.maximumHeight)}p` : `up-to-${input.maximumHeight}p`,
          width: width && Number.isInteger(width) ? width : null,
          height: height && Number.isInteger(height) ? Math.min(height, input.maximumHeight) : null,
          sizeBytes: details.size,
          sha256: checksum,
          expiresAt: new Date(committedAt + ARTIFACT_TTL_MS).toISOString()
        }
      });
      // yt-dlp can preserve an old Last-Modified. Start the janitor clock at publication.
      await utimes(preparedPath, new Date(committedAt), new Date(committedAt));
      input.signal?.throwIfAborted();
      if (this.now() >= deadline) throw new Error("Artifact preparation timed out.");
      await rename(preparedPath, finalPath);
      return response;
    } finally {
      try {
        await rm(work, { recursive: true, force: true });
      } finally {
        this.active = false;
      }
    }
  }
}
