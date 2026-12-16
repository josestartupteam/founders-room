"""Collect startup-market headlines from public RSS feeds into data/news.json.

Runs in GitHub Actions every few hours (.github/workflows/news.yml); can also run locally.
Only the headline, link, source and date are kept, never article text.
Standard library only, so the workflow needs no installs.
"""
from __future__ import annotations

import datetime as dt
import email.utils
import html
import json
import pathlib
import re
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "news.json"
MAX_ITEMS = 150
MAX_AGE_DAYS = 21
USER_AGENT = "FoundersRoomNewsBot/1.0 (+https://josestartupteam.github.io/founders-room/)"


def google_news(query: str, lang: str) -> str:
    """Google News RSS search; lang 'he' searches Israeli Hebrew sources, 'en' English ones."""
    region = "hl=he&gl=IL&ceid=IL:he" if lang == "he" else "hl=en-US&gl=US&ceid=US:en"
    return f"https://news.google.com/rss/search?q={urllib.parse.quote(query)}&{region}"


# keep: "all" keeps every item; "business" keeps only items about money moving (rounds, exits, funds).
FEEDS = [
    {"name": "Geektime", "url": "https://www.geektime.co.il/feed/", "region": "il", "keep": "business"},
    {"name": "Google News · גיוסים בישראל", "url": google_news("סטארטאפ גייס OR סבב גיוס OR אקזיט when:7d", "he"), "region": "il", "keep": "business"},
    {"name": "Google News · Israeli startups", "url": google_news("Israeli startup raises OR acquires OR acquisition when:7d", "en"), "region": "il", "keep": "business"},
    {"name": "Google News · Cyber funding", "url": google_news("cybersecurity startup raises OR acquires when:7d", "en"), "region": "global", "keep": "business"},
    {"name": "Crunchbase News", "url": "https://news.crunchbase.com/feed/", "region": "global", "keep": "all"},
    {"name": "TechCrunch Venture", "url": "https://techcrunch.com/category/venture/feed/", "region": "global", "keep": "all"},
    {"name": "TechCrunch Security", "url": "https://techcrunch.com/category/security/feed/", "region": "global", "keep": "business"},
    {"name": "SecurityWeek", "url": "https://www.securityweek.com/feed/", "region": "global", "keep": "business"},
]

TAGS = {
    "funding": r"\b(rais(e|es|ed|ing)|funding|series [a-f]\b|seed round|pre-seed|seed funding|round|valuation)\b|גייס|גיוס|סבב|הון סיכון|שווי",
    "exit": r"\b(acquir(e|es|ed|ing)|acquisition|buys|bought|merger|ipo|goes public|spac)\b|רוכשת|רכשה|נרכשה|רכישה|אקזיט|הנפקה|מיזוג",
    "fund": r"\b(new fund|closes .{0,40}fund|venture fund|vc fund|limited partners|lps?)\b|קרן הון|קרן חדשה",
    "cyber": r"\b(cyber|security|ciso|identity|zero trust|threat|siem|soc|ransomware|cloud security)\b|סייבר|אבטחת",
    "ai": r"\b(ai|artificial intelligence|llm|genai|agentic)\b|בינה מלאכותית",
}
ISRAEL = r"\b(israel|israeli|tel aviv|herzliya|jerusalem|haifa)\b|ישראל|ישראלי|תל אביב|הרצליה"


def text(el: ET.Element | None) -> str:
    return "" if el is None or el.text is None else el.text.strip()


def clean(s: str, limit: int) -> str:
    s = html.unescape(re.sub(r"<[^>]+>", " ", s))
    s = re.sub(r"\s+", " ", s).strip()
    return s[:limit]


def safe_url(u: str) -> str:
    u = u.strip()
    return u if re.match(r"^https?://", u, re.I) else ""


def parse_date(s: str) -> dt.datetime | None:
    if not s:
        return None
    try:
        d = email.utils.parsedate_to_datetime(s)
    except (TypeError, ValueError):
        try:
            d = dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
        except ValueError:
            return None
    return d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)


def fetch(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/rss+xml, application/xml, text/xml"})
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.read(5_000_000)


def items_of(xml: bytes):
    root = ET.fromstring(xml)
    atom = "{http://www.w3.org/2005/Atom}"
    for it in root.iter("item"):
        src = it.find("source")
        yield text(it.find("title")), text(it.find("link")), text(it.find("pubDate")), text(src) if src is not None else ""
    for it in root.iter(atom + "entry"):
        link = it.find(atom + "link")
        yield text(it.find(atom + "title")), (link.get("href", "") if link is not None else ""), text(it.find(atom + "updated")), ""


def main() -> None:
    now = dt.datetime.now(dt.timezone.utc)
    cutoff = now - dt.timedelta(days=MAX_AGE_DAYS)
    seen, items, status = set(), [], []
    for feed in FEEDS:
        try:
            raw = list(items_of(fetch(feed["url"])))
            kept = 0
            for title, link, date, via in raw:
                title, link = clean(title, 300), safe_url(link)
                published = parse_date(date)
                if not title or not link or not published or published < cutoff:
                    continue
                source = feed["name"]
                if feed["url"].startswith("https://news.google.com/"):
                    # Google News titles end with " - Publisher"; keep the publisher as the source.
                    m = re.match(r"^(.*)\s+-\s+([^-]{2,60})$", title)
                    if m:
                        title, source = m.group(1).strip(), m.group(2).strip()
                    elif via:
                        source = clean(via, 60)
                tags = [t for t, rx in TAGS.items() if re.search(rx, title, re.I)]
                if feed["keep"] == "business" and not {"funding", "exit", "fund"} & set(tags):
                    continue
                key = re.sub(r"[^\w]+", "", title.lower())[:80]
                if key in seen:
                    continue
                seen.add(key)
                region = "il" if feed["region"] == "il" or re.search(ISRAEL, title, re.I) else "global"
                items.append({"title": title, "url": link, "source": source, "region": region,
                              "tags": tags, "published": published.astimezone(dt.timezone.utc).isoformat(timespec="minutes")})
                kept += 1
            status.append({"name": feed["name"], "ok": True, "items": kept})
        except Exception as e:  # one broken feed must never stop the others
            status.append({"name": feed["name"], "ok": False, "error": type(e).__name__})
    items.sort(key=lambda x: x["published"], reverse=True)
    payload = {"updatedAt": now.isoformat(timespec="minutes"), "sources": status, "items": items[:MAX_ITEMS]}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    old = json.loads(OUT.read_text("utf-8")) if OUT.exists() else {}
    if old.get("items") == payload["items"] and old.get("sources") == payload["sources"]:
        print("no change")
        return
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", "utf-8")
    print(f"{len(payload['items'])} items;", ", ".join(f"{s['name']}={'ok:' + str(s['items']) if s['ok'] else s['error']}" for s in status))


if __name__ == "__main__":
    main()
