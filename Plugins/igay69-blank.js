// igay69: bestonlinecams smartup -> blank HTML page.
//
// Why a script instead of a rewrite rule:
// - The smartup URL (go.bestonlinecams.com/smartup/<hash>) is loaded as a
//   top-level NAVIGATION (sec-fetch-dest: document), not a subresource.
// - reject-dict returns "{}" JSON -> Safari cannot render JSON as a document
//   and shows a download prompt with the hash as the filename.
// - reject-200 returns an empty body -> the site's ad verification sees no
//   content and shows the AD VERIFICATION UNAVAILABLE wall.
// - A 200 with a small non-empty HTML body fixes both: a navigation renders
//   a blank page (no download prompt) and the verification sees content.
//
// The real server normally 302-redirects to an ad landing page; this script
// replaces the whole response, so no ad ever loads.
$done({
  status: 200,
  headers: {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store"
  },
  body: "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title></title></head><body></body></html>"
});
