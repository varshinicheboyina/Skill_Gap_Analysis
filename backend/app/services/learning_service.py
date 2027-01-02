from __future__ import annotations

import logging
from typing import Any, Dict, List
from urllib.parse import quote_plus

import httpx

from app.core.config import get_settings
from app.data.seed_data import CURATED_BOOKS, CURATED_COURSES, PLATFORM_SEARCH_TEMPLATES

logger = logging.getLogger(__name__)


def _youtube_search_fallbacks(skill: str, difficulty: str) -> List[Dict[str, Any]]:
    """Real clickable YouTube search URLs — never fabricated video IDs."""
    level_hint = difficulty.lower() if difficulty and difficulty.lower() != "all" else "complete tutorial"
    queries = [
        (
            f"{skill} Full Course ({difficulty if difficulty != 'All' else 'Beginner to Intermediate'})",
            f"https://www.youtube.com/results?search_query={quote_plus(f'{skill} full course {level_hint}')}",
            "YouTube Search · Full Courses",
            "Self-paced video course",
            "Free",
            f"Live YouTube search results for comprehensive {skill} tutorials (YouTube API key not configured).",
        ),
        (
            f"{skill} Hands-On Project Playlist",
            f"https://www.youtube.com/results?search_query={quote_plus(f'{skill} project playlist')}&sp=EgIQAw%253D%253D",
            "YouTube Search · Playlists",
            "Multi-video playlist",
            "Free",
            f"Filtered YouTube playlist search to build real portfolio projects using {skill}.",
        ),
        (
            f"{skill} Crash Course & Interview Prep",
            f"https://www.youtube.com/results?search_query={quote_plus(f'{skill} crash course interview concepts')}",
            "YouTube Search · Crash Courses",
            "1–3 hrs typical",
            "Free",
            f"Quick conceptual refreshers and technical interview walkthroughs for {skill}.",
        ),
    ]
    out: List[Dict[str, Any]] = []
    for idx, (title, url, provider, duration, price_status, desc) in enumerate(queries):
        out.append({
            "resource_key": f"yt-search:{skill.lower()}:{idx}",
            "skill_name": skill,
            "resource_type": "youtube",
            "title": title,
            "provider": provider,
            "url": url,
            "difficulty": difficulty if difficulty in ("Beginner", "Intermediate", "Advanced") else "Beginner",
            "duration": duration,
            "price_status": price_status,
            "description": desc,
            "thumbnail_url": None,
            "source_mode": "youtube_search",
        })
    return out


async def fetch_youtube_resources(skill: str, difficulty: str = "All") -> List[Dict[str, Any]]:
    settings = get_settings()
    if not settings.youtube_enabled:
        return _youtube_search_fallbacks(skill, difficulty)

    q = f"{skill} {difficulty if difficulty != 'All' else ''} tutorial".strip()
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                "https://www.googleapis.com/youtube/v3/search",
                params={
                    "part": "snippet",
                    "q": q,
                    "type": "video,playlist",
                    "maxResults": 4,
                    "key": settings.youtube_api_key,
                    "relevanceLanguage": "en",
                },
            )
            resp.raise_for_status()
            data = resp.json()
    except Exception as exc:
        logger.warning("YouTube API fallback for %s: %s", skill, exc)
        return _youtube_search_fallbacks(skill, difficulty)

    items: List[Dict[str, Any]] = []
    for item in data.get("items", []):
        id_obj = item.get("id", {})
        snippet = item.get("snippet", {})
        video_id = id_obj.get("videoId")
        playlist_id = id_obj.get("playlistId")
        if video_id:
            url = f"https://www.youtube.com/watch?v={video_id}"
            key = f"yt-vid:{video_id}"
            dur = "Video Tutorial"
        elif playlist_id:
            url = f"https://www.youtube.com/playlist?list={playlist_id}"
            key = f"yt-pl:{playlist_id}"
            dur = "Video Playlist"
        else:
            continue
        thumbs = snippet.get("thumbnails", {})
        thumb = (thumbs.get("high") or thumbs.get("medium") or thumbs.get("default") or {}).get("url")
        items.append({
            "resource_key": key,
            "skill_name": skill,
            "resource_type": "youtube",
            "title": snippet.get("title", f"{skill} Tutorial"),
            "provider": snippet.get("channelTitle", "YouTube"),
            "url": url,
            "difficulty": difficulty if difficulty in ("Beginner", "Intermediate", "Advanced") else "Intermediate",
            "duration": dur,
            "price_status": "Free",
            "description": (snippet.get("description") or "")[:220],
            "thumbnail_url": thumb,
            "source_mode": "youtube_api",
        })
    return items or _youtube_search_fallbacks(skill, difficulty)


async def fetch_book_resources(skill: str, difficulty: str = "All") -> List[Dict[str, Any]]:
    settings = get_settings()
    books: List[Dict[str, Any]] = []

    # Try Google Books API first if configured
    if settings.google_books_enabled:
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.get(
                    "https://www.googleapis.com/books/v1/volumes",
                    params={
                        "q": f"{skill} programming",
                        "maxResults": 3,
                        "key": settings.google_books_api_key,
                    },
                )
                resp.raise_for_status()
                for vol in resp.json().get("items", []):
                    info = vol.get("volumeInfo", {})
                    title = info.get("title")
                    link = info.get("infoLink")
                    if not title or not link:
                        continue
                    authors = ", ".join(info.get("authors", ["Unknown Author"]))
                    thumb = (info.get("imageLinks") or {}).get("thumbnail")
                    if thumb and thumb.startswith("http://"):
                        thumb = "https://" + thumb[len("http://"):]
                    books.append({
                        "resource_key": f"gb:{vol.get('id', quote_plus(title))}",
                        "skill_name": skill,
                        "resource_type": "book",
                        "title": title,
                        "provider": authors,
                        "url": link,
                        "difficulty": difficulty if difficulty in ("Beginner", "Intermediate", "Advanced") else "Intermediate",
                        "duration": f"{info.get('pageCount')} pages" if info.get("pageCount") else "Reference book",
                        "price_status": "Book / Library",
                        "description": (info.get("description") or f"Recommended book covering {skill}.")[:220],
                        "thumbnail_url": thumb,
                        "source_mode": "google_books",
                    })
        except Exception as exc:
            logger.warning("Google Books API failed for %s: %s", skill, exc)

    # Try Open Library API (public, no key required)
    if not books:
        try:
            async with httpx.AsyncClient(timeout=6.0) as client:
                resp = await client.get(
                    "https://openlibrary.org/search.json",
                    params={"q": f"{skill} software engineering programming", "limit": 4},
                )
                resp.raise_for_status()
                for doc in resp.json().get("docs", [])[:3]:
                    title = doc.get("title")
                    key = doc.get("key")
                    if not title or not key:
                        continue
                    authors = ", ".join((doc.get("author_name") or ["Unknown Author"])[:2])
                    cover_i = doc.get("cover_i")
                    thumb = f"https://covers.openlibrary.org/b/id/{cover_i}-M.jpg" if cover_i else None
                    first_year = doc.get("first_publish_year")
                    books.append({
                        "resource_key": f"ol:{key}",
                        "skill_name": skill,
                        "resource_type": "book",
                        "title": title,
                        "provider": authors,
                        "url": f"https://openlibrary.org{key}",
                        "difficulty": difficulty if difficulty in ("Beginner", "Intermediate", "Advanced") else "Intermediate",
                        "duration": f"Published {first_year}" if first_year else "Book",
                        "price_status": "Library / Retail",
                        "description": f"Verified Open Library entry for studying {skill} concepts and practical foundations.",
                        "thumbnail_url": thumb,
                        "source_mode": "open_library",
                    })
        except Exception as exc:
            logger.warning("Open Library API unavailable for %s: %s", skill, exc)

    # Curated fallback (always real Open Library search URLs)
    if not books:
        matched = [b for b in CURATED_BOOKS if b["skill"].lower() == skill.lower()]
        for b in matched:
            books.append({
                "resource_key": f"book-curated:{b['skill'].lower()}:{quote_plus(b['title'])}",
                "skill_name": skill,
                "resource_type": "book",
                "title": b["title"],
                "provider": b["author"],
                "url": b["url"],
                "difficulty": b["difficulty"],
                "duration": "Reference book",
                "price_status": "Library / Retail",
                "description": b["description"],
                "thumbnail_url": None,
                "source_mode": "curated_book_link",
            })
        if not books:
            books.append({
                "resource_key": f"ol-search:{skill.lower()}",
                "skill_name": skill,
                "resource_type": "book",
                "title": f"{skill} Books on Open Library",
                "provider": "Open Library Catalog",
                "url": f"https://openlibrary.org/search?q={quote_plus(skill)}",
                "difficulty": difficulty if difficulty in ("Beginner", "Intermediate", "Advanced") else "Beginner",
                "duration": "Curated catalog",
                "price_status": "Free borrow / Retail",
                "description": f"Browse verified books, editions, and previews covering {skill} on Open Library.",
                "thumbnail_url": None,
                "source_mode": "open_library_search",
            })

    return books


def get_course_resources(skill: str, difficulty: str = "All") -> List[Dict[str, Any]]:
    courses: List[Dict[str, Any]] = []
    exact = [c for c in CURATED_COURSES if c["skill"].lower() == skill.lower()]
    for c in exact:
        if difficulty != "All" and c["level"].lower() != difficulty.lower():
            continue
        courses.append({
            "resource_key": f"course:{c['provider'].lower()}:{quote_plus(c['title'])}",
            "skill_name": skill,
            "resource_type": "course",
            "title": c["title"],
            "provider": c["provider"],
            "url": c["url"],
            "difficulty": c["level"],
            "duration": c["duration"],
            "price_status": c["price_status"],
            "description": c["description"],
            "thumbnail_url": None,
            "source_mode": "curated_verified",
        })

    # Add canonical platform search links so Coursera, Udemy, edX, Microsoft Learn, AWS, NPTEL are always reachable
    seen_providers = {c["provider"] for c in courses}
    q = quote_plus(skill)
    for tpl in PLATFORM_SEARCH_TEMPLATES:
        if tpl["provider"] in seen_providers:
            continue
        if len(courses) >= 4:
            break
        courses.append({
            "resource_key": f"course-search:{tpl['provider'].lower()}:{skill.lower()}",
            "skill_name": skill,
            "resource_type": "course",
            "title": f"{skill} Courses on {tpl['provider']}",
            "provider": tpl["provider"],
            "url": tpl["url_tpl"].format(q=q),
            "difficulty": difficulty if difficulty in ("Beginner", "Intermediate", "Advanced") else "All Levels",
            "duration": "Varies by course",
            "price_status": tpl["price_status"],
            "description": f"Direct search on {tpl['provider']} for verified {skill} courses and hands-on labs.",
            "thumbnail_url": None,
            "source_mode": "platform_search",
        })
    return courses


async def gather_recommendations_for_skills(
    skills: List[str],
    difficulty: str = "All",
    resource_type: str = "all",
) -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    # Cap live external queries per request for snappy performance
    target_skills = skills[:5] if skills else ["Python", "SQL", "Docker"]
    for skill in target_skills:
        if resource_type in ("all", "youtube"):
            results.extend(await fetch_youtube_resources(skill, difficulty))
        if resource_type in ("all", "book"):
            results.extend(await fetch_book_resources(skill, difficulty))
        if resource_type in ("all", "course"):
            results.extend(get_course_resources(skill, difficulty))
    return results
