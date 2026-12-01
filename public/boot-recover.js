(function () {
  var KEY = 'quantia.boot.recover.v2';
  function shouldRecover(msg) {
    msg = String(msg || '').toLowerCase();
    return (
      msg.indexOf('chunkloaderror') !== -1 ||
      msg.indexOf('loading chunk') !== -1 ||
      msg.indexOf('failed to fetch dynamically imported module') !== -1 ||
      msg.indexOf('importing a module script failed') !== -1
    );
  }
  function recover(reason) {
    try {
      if (!shouldRecover(reason)) return;
      var now = Date.now();
      var last = Number(sessionStorage.getItem(KEY) || 0);
      if (Number.isFinite(last) && now - last < 30000) return;
      sessionStorage.setItem(KEY, String(now));
    } catch (e) {}
    var tasks = [];
    try {
      if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
        tasks.push(
          navigator.serviceWorker
            .getRegistrations()
            .then(function (regs) {
              return Promise.all(
                regs.map(function (r) {
                  try {
                    return r.unregister();
                  } catch (e) {
                    return false;
                  }
                }),
              );
            })
            .catch(function () {}),
        );
      }
      if ('caches' in window && caches.keys) {
        tasks.push(
          caches
            .keys()
            .then(function (keys) {
              return Promise.all(
                keys.map(function (k) {
                  try {
                    return caches.delete(k);
                  } catch (e) {
                    return false;
                  }
                }),
              );
            })
            .catch(function () {}),
        );
      }
    } catch (e) {}
    var reload = function () {
      try {
        location.reload();
      } catch (e) {}
    };
    if (tasks.length > 0 && typeof Promise !== 'undefined') {
      var settled = Promise.allSettled ? Promise.allSettled(tasks) : Promise.all(tasks);
      var timeout = new Promise(function (resolve) {
        setTimeout(resolve, 1500);
      });
      Promise.race([settled, timeout]).then(reload, reload);
    } else {
      reload();
    }
  }
  window.addEventListener(
    'error',
    function (e) {
      recover((e && e.error && e.error.message) || (e && e.message) || 'error');
    },
    true,
  );
  window.addEventListener('unhandledrejection', function (e) {
    recover((e && e.reason && e.reason.message) || (e && e.reason) || 'unhandledrejection');
  });
})();
