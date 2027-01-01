import { existsSync } from "node:fs";
import { mkdtemp, readdir, rm, truncate, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ArtifactCapacityError, ArtifactValidationError, ARTIFACT_TTL_MS, MAXIMUM_ARTIFACT_BYTES, YtDlpArtifactStore } from "../src/artifact";

describe("yt-dlp temporary artifact store", () => {
  it.each(["complete","silent","wrong-extractor","oversized","missing-hint","too-tall","missing-size"])("validates X progressive MP4 (%s)", async scenario => {
    const root = await mkdtemp(join(tmpdir(), "tikdd-x-"));
    try {
      const store = new YtDlpArtifactStore(root, async (command,args) => {
        if (command === "ffprobe") return JSON.stringify({format:{format_name:"mp4"},
          streams:scenario === "silent" ? [{codec_type:"video"}] : [{codec_type:"video",width:1280, height:scenario==="too-tall"?1080:scenario==="missing-size"?null:720},{codec_type:"audio"}]});
        expect(args).toContain("Twitter,-generic");
        expect(args).toContain("--no-plugin-dirs");
        expect(args[args.indexOf("--format")+1]).toBe("b[ext=mp4][protocol=https][height<=?720][filesize<=?96000000]");
        expect(args[args.indexOf("--max-filesize")+1]).toBe("96000000");
        for (const flag of ["--retries","--fragment-retries","--extractor-retries"]) expect(args[args.indexOf(flag)+1]).toBe("0");
        const file = args[args.indexOf("--output")+1]!.replace("%(ext)s","mp4");
        await writeFile(file,"fixture");
        if (scenario === "oversized") await truncate(file,96_000_001);
        return JSON.stringify({sourceId:"123",extractor:scenario === "wrong-extractor" ? "Generic" : "Twitter",
          width:1280,height:scenario==="missing-hint"?null:720,thumbnail:"https://pbs.twimg.com/fixture.jpg"});
      });
      const run = store.prepare({requestId:"x-test",platform:"x",url:"https://x.com/example/status/123",deadlineMs:35000,maximumHeight:720});
      if (scenario === "complete" || scenario === "missing-hint") await expect(run).resolves.toMatchObject({thumbnailUrl:null,artifact:{quality:"720p"}});
      else {
        await expect(run).rejects.toBeInstanceOf(ArtifactValidationError);
        expect(await readdir(root)).toEqual([]);
      }
    } finally { await rm(root,{recursive:true,force:true}); }
  });
  it.each(["complete","silent","wrong-extractor","oversized","missing-hint","too-tall","missing-size"])("validates a split-track Reel (%s)", async scenario => {
    const root = await mkdtemp(join(tmpdir(), "tikdd-reel-"));
    try {
      const store = new YtDlpArtifactStore(root, async (command,args) => {
        if (command === "ffprobe") return JSON.stringify({format:{format_name:"mp4"},
          streams: scenario === "silent" ? [{codec_type:"video"}] : [{codec_type:"video"},{codec_type:"audio"}]});
        expect(args).toContain("Instagram,-generic");
        expect(args).toContain("--no-plugin-dirs");
        expect(args[args.indexOf("--format")+1]).toBe("bv[ext=mp4][protocol=https][height<=1920][width<=1080]+ba[ext=m4a][protocol=https]");
        expect(args[args.indexOf("--max-filesize")+1]).toBe("96000000");
        for (const flag of ["--retries","--fragment-retries","--extractor-retries"]) expect(args[args.indexOf(flag)+1]).toBe("0");
        const path = args[args.indexOf("--output")+1]!.replace("%(ext)s","mp4");
        await writeFile(path, "fixture");
        if (scenario === "oversized") await truncate(path,96_000_001);
        return JSON.stringify({sourceId:"fixture",extractor:scenario === "wrong-extractor" ? "Generic" : "Instagram",
          thumbnail:"https://evil.test/thumbnail.jpg",width:1080,height:1920});
      });
      const run = store.prepare({requestId:"reel-test",platform:"instagram",
        url:"https://www.instagram.com/reel/fixture/",deadlineMs:35_000,maximumHeight:1920});
      if (scenario === "complete") {
        await expect(run).resolves.toMatchObject({thumbnailUrl:null,artifact:{height:1920,width:1080,quality:"1080p"}});
      } else {
        await expect(run).rejects.toBeInstanceOf(ArtifactValidationError);
        expect(await readdir(root)).toEqual([]);
      }
    } finally { await rm(root,{recursive:true,force:true}); }
  });

  it("prepares one bounded MP4 with an opaque id and removes it after TTL", async () => {
    const root = await mkdtemp(join(tmpdir(), "tikdd-ytdlp-"));
    let current = 1_800_000_000_000;
    try {
      const store = new YtDlpArtifactStore(root, async (command, args) => {
        expect(command).toBe("yt-dlp");
        const output = args[args.indexOf("--output") + 1]!;
        expect(args.join(" ")).toContain("height<=720");
        expect(args.join(" ")).toContain('"thumbnail":%(thumbnail)j');
        await writeFile(output.replace("%(ext)s", "mp4"), Buffer.from([0, 1, 2, 3]));
        return JSON.stringify({ sourceId: "sample", title: "Sample", author: null,
          durationSeconds: 12, extractor: "Dailymotion",
          thumbnail: "https://s1.dmcdn.net/v/fixture/x720.jpg#fragment", width: 640, height: 360 });
      }, "yt-dlp", () => current, () => "a".repeat(32));
      const result = await store.prepare({ requestId: "req-1", platform: "dailymotion",
        url: "https://www.dailymotion.com/video/sample", deadlineMs: 175_000, maximumHeight: 720 });
      expect(result.artifact).toMatchObject({ id: `yta_${"a".repeat(32)}`, sizeBytes: 4,
        mimeType: "video/mp4", quality: "360p" });
      expect(result.thumbnailUrl).toBe("https://s1.dmcdn.net/v/fixture/x720.jpg");
      expect(existsSync(join(root, `${result.artifact.id}.mp4`))).toBe(true);
      current += ARTIFACT_TTL_MS + 1;
      await store.cleanup();
      expect(existsSync(join(root, `${result.artifact.id}.mp4`))).toBe(false);
    } finally { await rm(root, { recursive: true, force: true }); }
  });

  it("keeps a valid artifact when the optional thumbnail is missing or unsafe", async () => {
    const root = await mkdtemp(join(tmpdir(), "tikdd-ytdlp-"));
    try {
      const store = new YtDlpArtifactStore(root, async (command, args) => {
        if (command === "ffprobe") return JSON.stringify({
          streams:[{codec_type:"video"},{codec_type:"audio"}],format:{format_name:"mp4"}
        });
        expect(args[args.indexOf("--output-na-placeholder")+1]).toBe("null");
        expect(command).toBe("yt-dlp");
        const output = args[args.indexOf("--output") + 1]!;
        await writeFile(output.replace("%(ext)s", "mp4"), Buffer.from([0, 1]));
        return JSON.stringify({ sourceId: "sample", title: "Sample", extractor: "Youtube",
          thumbnail: "https://evil.example.test/fixture.jpg", width: 320, height: 180 });
      }, "yt-dlp", Date.now, () => "d".repeat(32));
      const result = await store.prepare({ requestId: "req-thumbnail", platform: "youtube",
        url: "https://www.youtube.com/watch?v=sample", deadlineMs: 175_000, maximumHeight: 720 });
      expect(result.thumbnailUrl).toBeNull();
      expect(result.artifact.sizeBytes).toBe(2);
    } finally { await rm(root, { recursive: true, force: true }); }
  });

  it("does not publish a YouTube video missing its audio track", async () => {
    const root = await mkdtemp(join(tmpdir(),"tikdd-ytdlp-"));
    try {
      const store = new YtDlpArtifactStore(root,async (command,args) => {
        if (command==="ffprobe") return JSON.stringify({streams:[{codec_type:"video"}],format:{format_name:"mp4"}});
        await writeFile(args[args.indexOf("--output")+1]!.replace("%(ext)s","mp4"),Buffer.from([1,2]));
        return JSON.stringify({sourceId:"fixture",height:360});
      });
      await expect(store.prepare({requestId:"req-incomplete",platform:"youtube",
        url:"https://www.youtube.com/watch?v=sample",deadlineMs:175_000,maximumHeight:720}))
        .rejects.toBeInstanceOf(ArtifactValidationError);
      expect(await readdir(root)).toEqual([]);
    } finally { await rm(root,{recursive:true,force:true}); }
  });

  it("rejects concurrent preparation and removes an oversized partial artifact", async () => {
    const root = await mkdtemp(join(tmpdir(), "tikdd-ytdlp-"));
    let release!: () => void;
    const blocked = new Promise<void>((resolve) => { release = resolve; });
    try {
      const first = new YtDlpArtifactStore(root, async (command, args) => {
        expect(command).toBe("yt-dlp");
        await blocked;
        const output = args[args.indexOf("--output") + 1]!;
        await writeFile(output.replace("%(ext)s", "mp4"), Buffer.from([1]));
        return JSON.stringify({ sourceId: "one", title: "One", height: 360 });
      }, "yt-dlp", Date.now, () => "b".repeat(32));
      const input = { requestId: "req-2", platform: "dailymotion" as const,
        url: "https://www.dailymotion.com/video/sample", deadlineMs: 175_000, maximumHeight: 720 };
      const running = first.prepare(input);
      await expect(first.prepare({ ...input, requestId: "req-3" })).rejects.toBeInstanceOf(ArtifactCapacityError);
      release();
      await running;

      const oversized = new YtDlpArtifactStore(root, async (command, args) => {
        expect(command).toBe("yt-dlp");
        const output = args[args.indexOf("--output") + 1]!;
        const path = output.replace("%(ext)s", "mp4");
        await writeFile(path, Buffer.from([1]));
        await truncate(path, MAXIMUM_ARTIFACT_BYTES + 1);
        return JSON.stringify({ sourceId: "large", title: "Large", height: 720 });
      }, "yt-dlp", Date.now, () => "c".repeat(32));
      await expect(oversized.prepare({ ...input, requestId: "req-4" })).rejects.toThrow(/size/i);
      expect((await readdir(root)).some((name) => name.includes("c".repeat(32)))).toBe(false);
    } finally { release?.(); await rm(root, { recursive: true, force: true }); }
  });

  it("probes Streamable within its deadline and starts TTL at commit even with an old upstream mtime", async () => {
    const root = await mkdtemp(join(tmpdir(), "tikdd-ytdlp-"));
    let current = 1_800_000_000_000;
    const commands: string[] = [];
    try {
      const store = new YtDlpArtifactStore(root, async (command, args, timeout) => {
        commands.push(command);
        if (command === "ffprobe") {
          expect(timeout).toBe(2_000);
          expect(args).toContain("stream=codec_type,width,height:stream_disposition=attached_pic:format=format_name");
          return JSON.stringify({ streams: [{ codec_type: "video" }, { codec_type: "audio" }],
            format: { format_name: "mov,mp4,m4a,3gp,3g2,mj2" } });
        }
        expect(args).toContain("Streamable,-generic");
        const path = args[args.indexOf("--output") + 1]!.replace("%(ext)s", "mp4");
        await writeFile(path, Buffer.from([1, 2]));
        await utimes(path, new Date(0), new Date(0));
        current += 173_000;
        return JSON.stringify({ sourceId: "fixture", title: "Fixture", extractor: "Streamable",
          thumbnail: "https://cdn-cf-west.streamable.com/media/fixture.jpg#fragment", height: 360 });
      }, "yt-dlp", () => current);
      const result = await store.prepare({ requestId: "req-fixture", platform: "streamable",
        url: "https://streamable.com/fixture", deadlineMs: 175_000, maximumHeight: 720 });
      expect(commands).toEqual(["yt-dlp", "ffprobe"]);
      expect(result.thumbnailUrl).toBe("https://cdn-cf-west.streamable.com/media/fixture.jpg");
      expect(Date.parse(result.artifact.expiresAt)).toBe(current + ARTIFACT_TTL_MS);
      current += ARTIFACT_TTL_MS - 1;
      await store.cleanup();
      expect(await readdir(root)).toEqual([`${result.artifact.id}.mp4`]);
      current += 2;
      await store.cleanup();
      expect(await readdir(root)).toEqual([]);
    } finally { await rm(root, { recursive: true, force: true }); }
  });

  it.each([
    ["no audio", [{ codec_type: "video" }], "mov"],
    ["no video", [{ codec_type: "audio" }], "mp4"],
    ["only cover art", [{ codec_type: "audio" }, { codec_type: "video", disposition: { attached_pic: 1 } }], "mp4"],
    ["wrong container", [{ codec_type: "video" }, { codec_type: "audio" }], "webm"]
  ])("rejects a Streamable artifact with %s", async (_reason, streams, formatName) => {
    const root = await mkdtemp(join(tmpdir(), "tikdd-ytdlp-"));
    try {
      const store = new YtDlpArtifactStore(root, async (command, args) => {
        if (command === "ffprobe") return JSON.stringify({ streams, format: { format_name: formatName } });
        const output = args[args.indexOf("--output") + 1]!;
        await writeFile(output.replace("%(ext)s", "mp4"), Buffer.from([0, 1]));
        return JSON.stringify({ sourceId: "silent", title: "Silent", extractor: "Streamable", height: 360 });
      }, "yt-dlp", Date.now, () => "e".repeat(32));
      await expect(store.prepare({ requestId: "req-silent", platform: "streamable",
        url: "https://streamable.com/fixture", deadlineMs: 175_000, maximumHeight: 720 }))
        .rejects.toBeInstanceOf(ArtifactValidationError);
      expect(await readdir(root)).toEqual([]);
    } finally { await rm(root, { recursive: true, force: true }); }
  });
});
