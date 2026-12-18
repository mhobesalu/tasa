"""Fill the App Store version that is being prepared (metadata, review notes, build, screenshots).
Never submits for review. Needs env ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH."""
import hashlib, json, os, sys, time, pathlib
import jwt, requests

APP = "6832898965"
HERE = pathlib.Path(__file__).parent
API = "https://api.appstoreconnect.apple.com/v1"

def tok():
    key = open(os.environ["ASC_KEY_PATH"]).read()
    now = int(time.time())
    return jwt.encode({"iss": os.environ["ASC_ISSUER_ID"], "iat": now, "exp": now + 1000, "aud": "appstoreconnect-v1"},
                      key, algorithm="ES256", headers={"kid": os.environ["ASC_KEY_ID"], "typ": "JWT"})

def call(method, path, body=None, **params):
    r = requests.request(method, path if path.startswith("http") else API + path, params=params or None,
                         headers={"Authorization": "Bearer " + tok(), "Content-Type": "application/json"},
                         data=json.dumps(body) if body is not None else None)
    if r.status_code >= 300:
        print(method, path, r.status_code, r.text[:1500]); r.raise_for_status()
    return r.json() if r.text else {}

vers = call("GET", f"/apps/{APP}/appStoreVersions", **{"filter[platform]": "IOS"})["data"]
print("states", [(v["attributes"]["versionString"], v["attributes"]["appStoreState"]) for v in vers])
ver = next(v for v in vers if v["attributes"]["appStoreState"] in ("PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED", "UNRESOLVED_ISSUES"))
vid = ver["id"]; print("version", ver["attributes"]["versionString"], vid)

call("PATCH", f"/appStoreVersions/{vid}", {"data": {"type": "appStoreVersions", "id": vid, "attributes": {
    "copyright": "2026 Sild Growth OÜ", "releaseType": "AFTER_APPROVAL"}}})

locs = call("GET", f"/appStoreVersions/{vid}/appStoreVersionLocalizations")["data"]
loc = locs[0]; lid = loc["id"]; print("locale", loc["attributes"]["locale"])
call("PATCH", f"/appStoreVersionLocalizations/{lid}", {"data": {"type": "appStoreVersionLocalizations", "id": lid, "attributes": {
    "description": (HERE / "description.txt").read_text().strip(),
    "keywords": "kodutöö,e-päevik,ATH,ADHD,planeerija,õppimine,kool,kontrolltöö,järeltöö,õpilane,tunniplaan",
    "promotionalText": "Peredele tasuta. Laps näeb ainult tänast päeva ja ühte sammu korraga. Andmed jäävad telefoni.",
    "supportUrl": "https://tasaplan.ee/", "marketingUrl": "https://tasaplan.ee/"}}})
print("metadata ok")

# review details
notes = (HERE / "review_notes.txt").read_text().strip()
attrs = {"contactFirstName": "Maria", "contactLastName": "Hõbesalu", "contactEmail": "maria@tasaplan.ee",
         "contactPhone": "+372 5826 2802", "demoAccountRequired": False, "notes": notes}
try:
    rd = call("GET", f"/appStoreVersions/{vid}/appStoreReviewDetail").get("data")
except Exception:
    rd = None
if rd:
    call("PATCH", f"/appStoreReviewDetails/{rd['id']}", {"data": {"type": "appStoreReviewDetails", "id": rd["id"], "attributes": attrs}})
else:
    call("POST", "/appStoreReviewDetails", {"data": {"type": "appStoreReviewDetails", "attributes": attrs,
         "relationships": {"appStoreVersion": {"data": {"type": "appStoreVersions", "id": vid}}}}})
print("review details ok")

# build: newest valid 1.0.0 build
builds = call("GET", "/builds", **{"filter[app]": APP, "filter[preReleaseVersion.version]": "1.0.0", "sort": "-uploadedDate", "limit": "5"})["data"]
valid = [b for b in builds if b["attributes"]["processingState"] == "VALID"]
if valid:
    b = valid[0]
    call("PATCH", f"/appStoreVersions/{vid}/relationships/build", {"data": {"type": "builds", "id": b["id"]}})
    print("build set", b["attributes"]["version"])
else:
    print("NO VALID 1.0.0 BUILD YET", [x["attributes"]["processingState"] for x in builds])

# screenshots: iPhone 6.7"/6.9" (1290x2796) and iPad 13" (2048x2732)
sets = call("GET", f"/appStoreVersionLocalizations/{lid}/appScreenshotSets")["data"]
for prefix, kind in (("ios-", "APP_IPHONE_67"), ("ipad-", "APP_IPAD_PRO_3GEN_129")):
    files = sorted(HERE.glob(prefix + "*.png"))
    if not files:
        continue
    s = next((x for x in sets if x["attributes"]["screenshotDisplayType"] == kind), None)
    if s:
        for old in call("GET", f"/appScreenshotSets/{s['id']}/appScreenshots")["data"]:
            call("DELETE", f"/appScreenshots/{old['id']}")
    else:
        s = call("POST", "/appScreenshotSets", {"data": {"type": "appScreenshotSets", "attributes": {"screenshotDisplayType": kind},
                 "relationships": {"appStoreVersionLocalization": {"data": {"type": "appStoreVersionLocalizations", "id": lid}}}}})["data"]
    for f in files:
        data = f.read_bytes()
        shot = call("POST", "/appScreenshots", {"data": {"type": "appScreenshots", "attributes": {"fileName": f.name, "fileSize": len(data)},
                    "relationships": {"appScreenshotSet": {"data": {"type": "appScreenshotSets", "id": s["id"]}}}}})["data"]
        for op in shot["attributes"]["uploadOperations"]:
            part = data[op["offset"]: op["offset"] + op["length"]]
            r = requests.request(op["method"], op["url"], data=part, headers={h["name"]: h["value"] for h in op["requestHeaders"]})
            r.raise_for_status()
        call("PATCH", f"/appScreenshots/{shot['id']}", {"data": {"type": "appScreenshots", "id": shot["id"],
             "attributes": {"uploaded": True, "sourceFileChecksum": hashlib.md5(data).hexdigest()}}})
        print("uploaded", kind, f.name)
print("DONE (not submitted)")
