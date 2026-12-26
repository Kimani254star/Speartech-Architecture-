/* Tells the Support Hub about new accounts, and about signed-in users of this app. */
(function () {
  var tag = document.currentScript, app = tag.dataset.app, key = tag.dataset.key, last = 0, who = '';
  var realFetch = window.fetch.bind(window);
  function send(email) {
    var k = 'sb_publishable_x-dPR7pzhvJgag9soW0I8w_yfKTmi6A';
    realFetch('https://xglsampckermarjpczdf.supabase.co/rest/v1/rpc/acx_report_usage', { method: 'POST', keepalive: true,
      headers: { apikey: k, Authorization: 'Bearer ' + k, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_app: app, p_user: email }) }).catch(function () {});
  }
  /* report a new account the moment the sign-up succeeds, even before the email is confirmed */
  window.fetch = function (input, init) {
    var url = String((input && input.url) || input), result = realFetch(input, init);
    if (url.indexOf('dvyboakfwecqnjqjczur.supabase.co/auth/v1/signup') > -1) {
      result.then(function (r) { if (r.ok) { var email = JSON.parse(init.body).email; if (email) send(email); } }).catch(function () {});
    }
    return result;
  };
  function report() {
    var e = '';
    try { var j = JSON.parse(localStorage.getItem(key) || sessionStorage.getItem(key)); e = (j.user && j.user.email) || j.email || ''; } catch (x) {}
    if (!e || document.hidden || (e === who && Date.now() - last < 300000)) return;
    who = e; last = Date.now(); send(e);
  }
  setInterval(report, 5000);
})();
