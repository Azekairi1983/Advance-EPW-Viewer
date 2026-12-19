"""Offline-only Commons cover candidate discovery. Never used by report rendering.

Input JSON array: [{id, country, region, city, lat, lon}]. Output is a review
queue, not a production manifest: confirm photo subject, location and rights,
then cache original bytes, calculate SHA-256 and run the manifest tests.
"""
import argparse
import html
import json
import math
import random
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


class TokenBucket:
    def __init__(self, rate=2.0, clock=time.monotonic, sleep=time.sleep):
        if not 0 < rate <= 2:
            raise ValueError('rate must be >0 and <=2 requests/second')
        self.rate, self.clock, self.sleep = rate, clock, sleep
        self.tokens, self.last = 1.0, clock()

    def take(self):
        while True:
            now = self.clock()
            self.tokens = min(1, self.tokens + (now - self.last) * self.rate)
            self.last = now
            if self.tokens >= 1:
                self.tokens -= 1
                return
            self.sleep((1 - self.tokens) / self.rate)


def retry_delay(attempt, retry_after=None, rng=random.uniform):
    try:
        # A server-provided waiting period takes precedence over jitter.
        floor = max(0, float(retry_after or 0))
    except ValueError:
        from email.utils import parsedate_to_datetime
        try:
            floor = max(0, parsedate_to_datetime(retry_after).timestamp() - time.time())
        except (ValueError, TypeError):
            floor = 0
    return max(floor, rng(0, min(60, 2 ** attempt)))


def plain(value):
    return html.unescape(re.sub(r'<[^>]*>', '', str(value or ''))).strip()


def km(lat, lon, other_lat, other_lon):
    p, q = math.radians(lat), math.radians(other_lat)
    a = math.sin((q-p)/2)**2 + math.cos(p)*math.cos(q)*math.sin(math.radians(other_lon-lon)/2)**2
    return 2*6371.0088*math.asin(min(1, math.sqrt(a)))


def candidates(payload, station):
    for page in payload.get('query', {}).get('pages', {}).values():
        info = (page.get('imageinfo') or [{}])[0]
        coord = (page.get('coordinates') or [{}])[0]
        m = info.get('extmetadata', {})
        get = lambda key: plain(m.get(key, {}).get('value'))
        lat, lon = coord.get('lat'), coord.get('lon')
        if not isinstance(lat, (int, float)) or not isinstance(lon, (int, float)) or not (-90 <= lat <= 90 and -180 <= lon <= 180):
            continue
        d = km(station['lat'], station['lon'], lat, lon)
        w, h = info.get('width', 0), info.get('height', 0)
        if d > 25 or not isinstance(w, int) or not isinstance(h, int) or min(w,h) < 720 or max(w,h) < 1200 or not .5 <= w/h <= 3:
            continue
        if get('LicenseShortName') != 'CC0 1.0' or get('LicenseUrl') != 'https://creativecommons.org/publicdomain/zero/1.0/' or not get('Artist') or get('Restrictions') or info.get('mime') != 'image/jpeg':
            continue
        source, url = info.get('descriptionurl', ''), info.get('url', '')
        if not source.startswith('https://commons.wikimedia.org/wiki/File:') or not url.startswith('https://upload.wikimedia.org/wikipedia/commons/'):
            continue
        yield dict(station_id=station['id'], country=station['country'], region=station['region'], city=station['city'], latitude=lat, longitude=lon, distance_km=round(d,2), title=page['title'], source_url=source, download_url=url, license=get('LicenseShortName'), attribution_text=get('Artist'), license_url=get('LicenseUrl'), width=w, height=h, review_required=True)


def discover(station, bucket, contact):
    params = dict(action='query', format='json', generator='geosearch', ggsprimary='all', ggsnamespace=6, ggscoord=f"{station['lat']}|{station['lon']}", ggsradius=10000, ggslimit=50, prop='imageinfo|coordinates', iiprop='url|mime|size|extmetadata', iiextmetadatafilter='Artist|LicenseShortName|LicenseUrl|Restrictions', maxlag=5)
    request = urllib.request.Request('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(params), headers={'User-Agent':f'KlimaKoIQ-CoverIndexer/1.0 ({contact})'})
    for attempt in range(4):
        bucket.take()
        try:
            with urllib.request.urlopen(request, timeout=15) as response:
                payload = json.load(response)
            if payload.get('error', {}).get('code') == 'maxlag':
                time.sleep(retry_delay(attempt, 5)); continue
            if payload.get('error'):
                raise RuntimeError(str(payload['error']))
            return list(candidates(payload, station))
        except urllib.error.HTTPError as err:
            if err.code not in (429, 503):
                raise
            time.sleep(retry_delay(attempt, err.headers.get('Retry-After')))
        except (TimeoutError, urllib.error.URLError):
            time.sleep(retry_delay(attempt))
    raise RuntimeError('provider temporarily unavailable; stop and resume later')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stations', type=Path)
    parser.add_argument('output', type=Path, help='review queue JSON, resumed if present')
    parser.add_argument('--contact', required=True, help='operator contact for Wikimedia API User-Agent')
    parser.add_argument('--rate', type=float, default=1.0)
    parser.add_argument('--limit', type=int, default=100, help='max previously unseen stations per run')
    args = parser.parse_args()
    stations = json.loads(args.stations.read_text())
    queue = json.loads(args.output.read_text()) if args.output.exists() else {}
    bucket = TokenBucket(args.rate)
    completed = 0
    for station in stations:
        key = f"{station['country']}:{station['id']}:{station['lat']}:{station['lon']}"
        if key in queue: continue
        if completed >= args.limit: break
        if not isinstance(station['lat'], (int, float)) or not isinstance(station['lon'], (int, float)) or not (-90 <= station['lat'] <= 90 and -180 <= station['lon'] <= 180):
            continue
        queue[key] = discover(station, bucket, args.contact)
        temp = args.output.with_suffix('.tmp')
        temp.write_text(json.dumps(queue, indent=2, ensure_ascii=False)+'\n'); temp.replace(args.output)
        completed += 1
    print(f'{completed} new stations examined; {len(queue)} total in review queue (not verified coverage)')


if __name__ == '__main__':
    main()
