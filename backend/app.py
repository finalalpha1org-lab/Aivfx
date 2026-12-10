"""Optional local AI worker for AIVFX. No hosted API and no API keys.

Runs on the creator's machine. Heavy jobs execute in a thread pool and are
pollable; this avoids blocking the browser and makes large model inference
independent from Vite. Models are downloaded by rembg on first run.
"""
from __future__ import annotations

import asyncio
import os
import shutil
import subprocess
import tempfile
import threading
import time
import uuid
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent
WORK = Path(os.environ.get("AIVFX_WORKDIR", ROOT / "work")).resolve()
WORK.mkdir(parents=True, exist_ok=True)
MAX_UPLOAD = 1024 * 1024 * 1024
MAX_SECONDS = 120
MAX_JOBS = 4

app = FastAPI(title="AIVFX Local Worker", version="0.1.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"], allow_methods=["GET", "POST"], allow_headers=["*"])
POOL = ThreadPoolExecutor(max_workers=1, thread_name_prefix="aivfx-worker")
JOBS: dict[str, dict[str, Any]] = {}
LOCK = threading.Lock()


@app.get("/api/local/health")
def health():
    ffmpeg = shutil.which("ffmpeg")
    try:
        import rembg  # noqa: F401
        rembg_ok = True
    except Exception:
        rembg_ok = False
    tracker_ok = hasattr(cv2, "legacy") and hasattr(cv2.legacy, "TrackerCSRT_create")
    return {
        "ready": bool(ffmpeg), "ffmpeg": bool(ffmpeg), "rembg": rembg_ok,
        "csrt_tracker": tracker_ok, "jobs_active": sum(j["status"] in ("queued", "running") for j in JOBS.values()),
        "notes": ["First AI segmentation downloads the open IS-Net model.", "Roto model is a general image matting model; inspect edges and motion on your footage.", "OpenCV tracking/inpainting is a local baseline, not a guarantee under occlusion or fast motion."],
    }


class TrackRequest(BaseModel):
    x: int = Field(ge=0); y: int = Field(ge=0)
    width: int = Field(gt=0); height: int = Field(gt=0)
    radius: int = Field(default=5, ge=1, le=20)


def _new_job(kind: str) -> str:
    with LOCK:
        active = sum(j["status"] in ("queued", "running") for j in JOBS.values())
        if active >= MAX_JOBS:
            raise HTTPException(429, "Local worker queue is full; wait for a job to finish.")
        job_id = uuid.uuid4().hex
        JOBS[job_id] = {"id": job_id, "kind": kind, "status": "queued", "progress": 0, "message": "Queued", "created": time.time(), "output": None, "error": None}
        return job_id


def _submit(job_id: str, fn, *args):
    def run():
        JOBS[job_id].update(status="running", message="Starting local processing")
        try:
            path = fn(job_id, *args)
            JOBS[job_id].update(status="done", progress=100, message="Finished", output=str(path))
        except Exception as exc:  # errors are surfaced in job state
            JOBS[job_id].update(status="error", message="Processing failed", error=str(exc))
    POOL.submit(run)


def _save_upload(upload: UploadFile, folder: Path) -> Path:
    suffix = Path(upload.filename or "input.mp4").suffix.lower()
    if suffix not in {".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v"}:
        suffix = ".mp4"
    target = folder / f"input{suffix}"
    total = 0
    with target.open("wb") as out:
        while chunk := upload.file.read(1024 * 1024):
            total += len(chunk)
            if total > MAX_UPLOAD:
                target.unlink(missing_ok=True)
                raise HTTPException(413, "Upload exceeds the 1 GiB local limit.")
            out.write(chunk)
    return target


def _probe(path: Path):
    cap = cv2.VideoCapture(str(path))
    if not cap.isOpened():
        raise ValueError("Could not decode this video. Try MP4 H.264 or WebM.")
    fps = cap.get(cv2.CAP_PROP_FPS) or 24
    frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    w, h = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    cap.release()
    if not frames or frames / fps > MAX_SECONDS:
        raise ValueError(f"Video must be between one frame and {MAX_SECONDS} seconds for this local prototype.")
    return w, h, fps, frames


def _progress(job_id, n, total, text):
    JOBS[job_id].update(progress=min(99, round(n * 100 / max(total, 1))), message=text)


def _person_roto(job_id: str, source: Path, background: str, threshold: float) -> Path:
    from rembg import new_session, remove
    w, h, fps, total = _probe(source)
    if w * h > 3840 * 2160:
        raise ValueError("Input exceeds 4K. Downscale before processing to protect memory.")
    folder = source.parent
    frames_dir = folder / "rgba_frames"
    frames_dir.mkdir()
    session = new_session("isnet-general-use")
    cap = cv2.VideoCapture(str(source))
    bg = tuple(int(background.lstrip("#")[i:i+2], 16) for i in (4, 2, 0))
    count = 0
    try:
        while True:
            ok, frame = cap.read()
            if not ok: break
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            rgba = remove(rgb, session=session, alpha_matting=True, alpha_matting_foreground_threshold=240, alpha_matting_background_threshold=10, alpha_matting_erode_size=10)
            if rgba.ndim == 3 and rgba.shape[2] == 4:
                alpha = rgba[:, :, 3:4].astype(np.float32) / 255
                matte_floor = threshold * 0.5
                alpha = np.clip((alpha - matte_floor) / max(1e-6, 1 - matte_floor), 0, 1)
                color = np.array(bg, dtype=np.float32).reshape(1, 1, 3)
                rgb = (rgba[:, :, :3] * alpha + color * (1 - alpha)).clip(0, 255).astype(np.uint8)
            else:
                rgb = rgba[:, :, :3].astype(np.uint8)
            cv2.imwrite(str(frames_dir / f"frame_{count:06d}.png"), cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR))
            count += 1
            if count % 3 == 0: _progress(job_id, count, total, "AI person/background segmentation (IS-Net)")
    finally:
        cap.release()
    output = folder / "roto.mp4"
    _encode_frames(frames_dir, output, fps, source)
    return output


def _encode_frames(frames_dir: Path, output: Path, fps: float, source: Path):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg: raise RuntimeError("FFmpeg is required. Install FFmpeg and restart the local worker.")
    pattern = str(frames_dir / "frame_%06d.png")
    # H.264 is broadly playable. Input audio is copied when present.
    cmd = [ffmpeg, "-y", "-framerate", str(fps), "-i", pattern, "-i", str(source), "-map", "0:v:0", "-map", "1:a?", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "copy", "-shortest", str(output)]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode:
        # Retry without optional audio mapping (some FFmpeg builds differ).
        cmd = [ffmpeg, "-y", "-framerate", str(fps), "-i", pattern, "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", str(output)]
        proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode: raise RuntimeError(f"FFmpeg encode failed: {proc.stderr[-1200:]}")


def _track_remove(job_id: str, source: Path, box: TrackRequest) -> Path:
    w, h, fps, total = _probe(source)
    if box.x + box.width > w or box.y + box.height > h:
        raise ValueError(f"Mask box must fit source dimensions ({w} × {h}).")
    if not hasattr(cv2, "legacy") or not hasattr(cv2.legacy, "TrackerCSRT_create"):
        raise RuntimeError("OpenCV CSRT is unavailable. Reinstall backend requirements with opencv-contrib-python-headless.")
    cap = cv2.VideoCapture(str(source))
    ok, first = cap.read()
    if not ok: raise ValueError("Could not read first frame.")
    tracker = cv2.legacy.TrackerCSRT_create()
    tracker.init(first, (box.x, box.y, box.width, box.height))
    silent_path = source.parent / "object_removed_silent.mp4"
    out_path = source.parent / "object_removed.mp4"
    writer = cv2.VideoWriter(str(silent_path), cv2.VideoWriter_fourcc(*"mp4v"), fps, (w, h))
    frame_no = 0
    try:
        frame = first
        while frame is not None:
            if frame_no:
                ok, frame = cap.read()
                if not ok: break
            ok_track, rect = tracker.update(frame)
            if ok_track:
                x, y, rw, rh = [int(v) for v in rect]
                pad = max(3, box.radius)
                x0, y0 = max(0, x-pad), max(0, y-pad)
                x1, y1 = min(w, x+rw+pad), min(h, y+rh+pad)
                mask = np.zeros((h, w), np.uint8)
                mask[y0:y1, x0:x1] = 255
                cleaned = cv2.inpaint(frame, mask, 5, cv2.INPAINT_TELEA)
            else:
                # Continue output without destructive guessing when tracking is lost.
                cleaned = frame
                JOBS[job_id]["message"] = "Tracker lost target; preserving source frame until reacquired."
            writer.write(cleaned)
            frame_no += 1
            if frame_no % 3 == 0: _progress(job_id, frame_no, total, "CSRT tracking + OpenCV temporal frame inpainting")
    finally:
        cap.release(); writer.release()
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg:
        cmd = [ffmpeg, "-y", "-i", str(silent_path), "-i", str(source), "-map", "0:v:0", "-map", "1:a?", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", str(out_path)]
        proc = subprocess.run(cmd, capture_output=True, text=True)
        if proc.returncode: raise RuntimeError(f"FFmpeg audio/video mux failed: {proc.stderr[-1000:]}")
        silent_path.unlink(missing_ok=True)
        return out_path
    return silent_path


@app.post("/api/local/video/person-cutout")
async def start_person_cutout(video: UploadFile = File(...), background: str = Form("#10131f"), threshold: float = Form(0.45)):
    if len(background) != 7 or not background.startswith("#") or not 0 <= threshold <= 1:
        raise HTTPException(400, "Invalid background color or threshold.")
    job_id = _new_job("person-cutout")
    folder = WORK / job_id; folder.mkdir()
    try: source = _save_upload(video, folder)
    except Exception: shutil.rmtree(folder, ignore_errors=True); raise
    _submit(job_id, _person_roto, source, background, threshold)
    return {"job_id": job_id}


@app.post("/api/local/video/object-remove")
async def start_object_remove(video: UploadFile = File(...), x: int = Form(...), y: int = Form(...), width: int = Form(...), height: int = Form(...), radius: int = Form(5)):
    try: box = TrackRequest(x=x, y=y, width=width, height=height, radius=radius)
    except Exception as exc: raise HTTPException(400, str(exc))
    job_id = _new_job("object-remove")
    folder = WORK / job_id; folder.mkdir()
    try: source = _save_upload(video, folder)
    except Exception: shutil.rmtree(folder, ignore_errors=True); raise
    _submit(job_id, _track_remove, source, box)
    return {"job_id": job_id}


@app.get("/api/local/jobs/{job_id}")
def job_status(job_id: str):
    job = JOBS.get(job_id)
    if not job: raise HTTPException(404, "Unknown local job.")
    return {k: v for k, v in job.items() if k != "output"} | {"download_url": f"/api/local/jobs/{job_id}/download" if job["status"] == "done" else None}


@app.get("/api/local/jobs/{job_id}/download")
def download_job(job_id: str):
    job = JOBS.get(job_id)
    if not job or job["status"] != "done" or not job.get("output"):
        raise HTTPException(404, "Result is not ready.")
    output = Path(job["output"])
    if not output.is_file(): raise HTTPException(404, "Result file has expired or was removed.")
    return FileResponse(output, filename=f"aivfx-{job['kind']}.mp4", media_type="video/mp4")
