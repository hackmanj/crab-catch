/* Crab Catch
   Keeps a missing assets/song.mp3 from showing a browser console error.
   The game only sends song requests with the X-Crab-Song header.
   When the real file is added, this passes it through unchanged.
   You do not need to edit this file unless you remove the header in game.js.
*/
self.addEventListener("install", function (event) {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", function (event) {
  var marked = false;
  try {
    marked = event.request.headers.get("X-Crab-Song") === "1";
  } catch (err) {
    return;
  }
  if (!marked) return;

  event.respondWith(
    fetch(event.request)
      .then(function (res) {
        if (!res || !res.ok || res.type === "opaqueredirect") {
          return missingSong();
        }
        return res;
      })
      .catch(function () {
        return missingSong();
      })
  );
});

function missingSong() {
  return new Response(null, {
    status: 204,
    headers: { "X-Crab-Missing": "1" }
  });
}
