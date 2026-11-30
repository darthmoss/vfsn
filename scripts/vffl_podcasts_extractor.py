import os
import sys
import struct
import email.utils
import datetime
import requests
import psycopg2
from dotenv import load_dotenv

# Load credentials from the root Next.js environment file
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(dotenv_path=os.path.join(SCRIPT_DIR, "..", ".env.local"))

DEFAULT_R2_BASE_URL = "https://pub-0c4249b44aee49eea5310580df9f6eb1.r2.dev"
R2_PUBLIC_BASE_URL = (os.getenv("R2_PUBLIC_BASE_URL") or DEFAULT_R2_BASE_URL).rstrip("/")
DB_URL = os.getenv("DATABASE_URL")


def parse_mvhd_duration(moov_bytes: bytes) -> int:
    """Locate the mvhd atom inside a moov box and return duration in whole seconds."""
    idx = moov_bytes.find(b"mvhd")
    if idx == -1:
        raise ValueError("Could not find 'mvhd' atom inside 'moov' box.")

    ver = moov_bytes[idx + 4]
    if ver == 0:
        timescale, duration = struct.unpack(">II", moov_bytes[idx + 16 : idx + 24])
    elif ver == 1:
        timescale, duration = struct.unpack(">IQ", moov_bytes[idx + 24 : idx + 36])
    else:
        raise ValueError(f"Unsupported 'mvhd' version: {ver}")

    if timescale == 0:
        raise ValueError("Invalid timescale (0) in 'mvhd' atom.")

    return int(round(duration / timescale))


def scan_remote_m4a_metadata(url: str) -> tuple[int, str, datetime.datetime]:
    """
    Walk top-level MP4/M4A boxes via HTTP Range requests to extract duration_seconds,
    mime_type, and published_at without downloading the entire audio payload.
    """
    head_resp = requests.head(url, timeout=15)
    if head_resp.status_code == 404:
        raise FileNotFoundError(f"Audio object not found in R2 at URL: {url}")
    head_resp.raise_for_status()

    total_bytes = int(head_resp.headers.get("Content-Length", 0))
    if total_bytes <= 0:
        raise ValueError(f"Invalid Content-Length ({total_bytes}) for {url}")

    mime_type = head_resp.headers.get("Content-Type", "audio/x-m4a")

    last_modified_str = head_resp.headers.get("Last-Modified")
    if last_modified_str:
        published_at = email.utils.parsedate_to_datetime(last_modified_str).replace(tzinfo=None)
    else:
        published_at = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)

    pos = 0
    while pos < total_bytes:
        end_hdr = min(pos + 15, total_bytes - 1)
        hdr_resp = requests.get(
            url,
            headers={"Range": f"bytes={pos}-{end_hdr}"},
            timeout=15,
        )
        hdr_resp.raise_for_status()
        hdr = hdr_resp.content
        if len(hdr) < 8:
            break

        size, box_type = struct.unpack(">I4s", hdr[:8])
        if size == 1:
            if len(hdr) < 16:
                raise ValueError("Truncated 64-bit box header in M4A stream.")
            size = struct.unpack(">Q", hdr[8:16])[0]
        elif size == 0:
            size = total_bytes - pos

        if box_type == b"moov":
            # Fetch up to 1 MB of the moov box (mvhd is always near the start of moov)
            fetch_end = min(pos + size - 1, pos + 1048576 - 1, total_bytes - 1)
            moov_resp = requests.get(
                url,
                headers={"Range": f"bytes={pos}-{fetch_end}"},
                timeout=30,
            )
            moov_resp.raise_for_status()
            duration_seconds = parse_mvhd_duration(moov_resp.content)
            return duration_seconds, mime_type, published_at

        if size <= 0:
            break
        pos += size

    raise ValueError(f"No 'moov' atom found in M4A file at {url}")


def main():
    if len(sys.argv) < 4:
        print(
            "Usage: python vffl_podcasts_extractor.py <year> <week> \"<title>\" [episode_type] [r2_key]"
        )
        print(
            "Example: python vffl_podcasts_extractor.py 2026 11 \"Week 11 Recap: Playoff Push\""
        )
        sys.exit(1)

    try:
        season_year = int(sys.argv[1])
        week = int(sys.argv[2]) if sys.argv[2].lower() != "none" else None
    except ValueError:
        print("Error: <year> and <week> must be valid integers (or 'none' for week).")
        sys.exit(1)

    title = sys.argv[3].strip()
    if not title:
        print("Error: <title> cannot be empty.")
        sys.exit(1)

    episode_type = sys.argv[4].strip() if len(sys.argv) > 4 else "weekly"

    if len(sys.argv) > 5:
        r2_key = sys.argv[5].strip()
    else:
        if week is None:
            print("Error: When <week> is 'none', you must explicitly supply [r2_key].")
            sys.exit(1)
        r2_key = f"VFFL_{season_year}-{week}.m4a"

    url = f"{R2_PUBLIC_BASE_URL}/{r2_key}"

    print(f"Scanning R2 audio metadata for '{r2_key}'...")
    print(f"Target URL: {url}")

    try:
        duration_seconds, mime_type, published_at = scan_remote_m4a_metadata(url)
    except Exception as exc:
        print(f"Error scanning audio from R2: {exc}")
        sys.exit(1)

    mins, secs = divmod(duration_seconds, 60)
    print(
        f"Detected Audio Metadata -> Duration: {duration_seconds}s ({mins}m {secs:02d}s) | "
        f"MIME: {mime_type} | Last-Modified (UTC): {published_at}"
    )

    if not DB_URL:
        print("Error: DATABASE_URL is not configured in .env.local.")
        sys.exit(1)

    print("Connecting to Neon Postgres...")
    conn = psycopg2.connect(DB_URL)
    cursor = conn.cursor()

    try:
        # Check if this r2_key already exists to preserve its all-time episode_number on re-runs
        cursor.execute(
            "SELECT id, episode_number FROM vffl.podcasts WHERE r2_key = %s;",
            (r2_key,),
        )
        existing = cursor.fetchone()

        if existing and existing[1] is not None:
            episode_number = existing[1]
            print(
                f"Existing podcast record found for '{r2_key}' (ID: {existing[0]}). "
                f"Preserving all-time Episode #{episode_number}."
            )
        else:
            cursor.execute("SELECT COALESCE(MAX(episode_number), 0) + 1 FROM vffl.podcasts;")
            episode_number = cursor.fetchone()[0]
            print(f"Assigning next all-time running Episode #{episode_number}.")

        cursor.execute(
            """
            INSERT INTO vffl.podcasts (
                season_year,
                week,
                title,
                url,
                duration_seconds,
                r2_key,
                mime_type,
                episode_number,
                published_at,
                episode_type
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (r2_key) DO UPDATE SET
                season_year = EXCLUDED.season_year,
                week = EXCLUDED.week,
                title = EXCLUDED.title,
                url = EXCLUDED.url,
                duration_seconds = EXCLUDED.duration_seconds,
                mime_type = EXCLUDED.mime_type,
                episode_number = COALESCE(vffl.podcasts.episode_number, EXCLUDED.episode_number),
                episode_type = EXCLUDED.episode_type
            RETURNING id, episode_number;
            """,
            (
                season_year,
                week,
                title,
                url,
                duration_seconds,
                r2_key,
                mime_type,
                episode_number,
                published_at,
                episode_type,
            ),
        )
        row_id, final_ep_num = cursor.fetchone()
        conn.commit()
        print(
            f"\nSuccessfully registered Podcast Episode #{final_ep_num} (DB ID: {row_id}) "
            f"-> '{title}' ({season_year} Week {week}, {duration_seconds}s)."
        )
    except Exception as exc:
        conn.rollback()
        print(f"Database error: {exc}")
        sys.exit(1)
    finally:
        cursor.close()
        conn.close()


if __name__ == "__main__":
    main()
