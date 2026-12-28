/* App shell for X-COMIX. HTML is network-first so a published edit shows up on the next visit. */
var CACHE = 'x-comix-shell-v3';

var PRECACHE = [
  '/',
  '/index.html',
  '/about.html',
  '/manifest.webmanifest',
  '/pwa.js',
  '/assets/logo.webp',
  '/assets/logo.jpg',
  '/assets/series1-pack.webp',
  '/assets/series1-pack.jpg'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(PRECACHE.map(function (url) {
        return fetch(new Request(url, { cache: 'reload' })).then(function (response) {
          if (!response || !response.ok) {
            throw new Error('Precache failed for ' + url);
          }
          return cleaned(response).then(function (stored) {
            return cache.put(url, stored);
          });
        });
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (key) {
        return key !== CACHE;
      }).map(function (key) {
        return caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url;
  try {
    url = new URL(request.url);
  } catch (error) {
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;

  var accept = request.headers.get('accept') || '';
  var isHTML = request.mode === 'navigate' || accept.indexOf('text/html') !== -1;
  event.respondWith(isHTML ? networkFirst(request) : staleWhileRevalidate(request));
});

function cleaned(response) {
  return response.blob().then(function (body) {
    return new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers
    });
  });
}

function networkFirst(request) {
  var path = new URL(request.url).pathname;
  return caches.open(CACHE).then(function (cache) {
    return fetch(request.url, {
      cache: 'reload',
      credentials: 'same-origin',
      redirect: 'follow',
      headers: { 'Accept': 'text/html' }
    }).then(function (response) {
      if (response && response.ok) {
        cleaned(response.clone()).then(function (copy) {
          return cache.put(request.url, copy);
        }).catch(function () {});
      }
      if (response && response.redirected) return cleaned(response.clone());
      return response;
    }).catch(function () {
      return matchPage(cache, path).then(function (cached) {
        if (cached) return cached;
        if (request.mode !== 'navigate') throw new Error('offline');
        return matchPage(cache, '/').then(function (home) {
          if (home) return home;
          throw new Error('offline');
        });
      });
    });
  });
}

function matchPage(cache, path) {
  var urls = (path === '/' || path === '/index.html') ? ['/', '/index.html'] : [path];
  return urls.reduce(function (prev, url) {
    return prev.then(function (found) {
      return found || cache.match(url, { ignoreSearch: true });
    });
  }, Promise.resolve(undefined));
}

function staleWhileRevalidate(request) {
  return caches.open(CACHE).then(function (cache) {
    return cache.match(request, { ignoreSearch: true }).then(function (cached) {
      var network = fetch(request).then(function (response) {
        if (response && response.ok) {
          cleaned(response.clone()).then(function (copy) {
            return cache.put(request.url, copy);
          }).catch(function () {});
        }
        return response;
      }).catch(function (error) {
        if (cached) return cached;
        throw error;
      });
      return cached || network;
    });
  });
}
